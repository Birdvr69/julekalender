const express = require("express");
const argon2 = require("argon2");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const path = require("node:path");
require("dotenv").config();

const User = require("./models/user");
const Door = require("./models/door");
const Answer = require("./models/answer");

const app = express();
const calendarYear = Number(process.env.CALENDAR_YEAR || new Date().getFullYear());
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
};

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// Sjekker at brukeren har logget inn før en beskyttet side åpnes.
async function requireUser(req, res, next) {
  const token = req.cookies.jwt;
  if (!token) return res.redirect("/login");

  let data;
  try {
    data = jwt.verify(token, process.env.SECRET_JWT);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.clearCookie("jwt", cookieOptions);
      return res.redirect("/login");
    }
    return next(error);
  }

  if (data.purpose !== "login") {
    res.clearCookie("jwt", cookieOptions);
    return res.redirect("/login");
  }

  const user = await User.findById(data.userId);
  if (!user) {
    res.clearCookie("jwt", cookieOptions);
    return res.redirect("/login");
  }

  req.user = user;
  return next();
}

// Sjekker at den innloggede brukeren har administratorrolle.
function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).send("Du har ikke tilgang til denne siden.");
  }
  return next();
}

// Registreringsskjema.
app.get("/register-user", (req, res) => {
  res.render("register", { error: "" });
});

// Lager en bruker og lagrer passordet som en hash, ikke som vanlig tekst.
app.post("/register-user", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const { password, repeatpassword } = req.body;

  if (!/^[^@\s]+@afk\.no$/.test(email) || typeof password !== "string" || password.length < 8) {
    return res.status(400).render("register", {
      error: "Bruk AFK-e-post og et passord med minst 8 tegn.",
    });
  }
  if (password !== repeatpassword) {
    return res.status(400).render("register", { error: "Passordene er ikke like." });
  }
  if (await User.exists({ email })) {
    return res.status(409).render("register", { error: "E-posten er allerede registrert." });
  }

  try {
    await User.create({ email, password: await argon2.hash(password) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).render("register", { error: "E-posten er allerede registrert." });
    }
    throw error;
  }

  return res.redirect("/login");
});

// Innloggingsskjema.
app.get("/login", (req, res) => {
  res.render("login", { error: "" });
});

// Sjekker passordet og lager en innloggingstoken.
app.post("/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = await User.findOne({ email });

  if (!user || !user.password || typeof req.body.password !== "string") {
    return res.status(401).render("login", { error: "E-post eller passord er feil." });
  }
  if (!(await argon2.verify(user.password, req.body.password))) {
    return res.status(401).render("login", { error: "E-post eller passord er feil." });
  }

  const token = jwt.sign(
    { userId: user._id.toString(), purpose: "login" },
    process.env.SECRET_JWT,
    { expiresIn: "1d" },
  );
  res.cookie("jwt", token, { ...cookieOptions, maxAge: 24 * 60 * 60 * 1000 });
  return res.redirect(user.role === "admin" ? "/admin" : "/");
});

// Logger ut ved å slette innloggingstokenen.
app.post("/logout", (req, res) => {
  res.clearCookie("jwt", cookieOptions);
  return res.redirect("/");
});

// Viser kalenderen med lukene sortert etter nummer.
app.get("/", async (req, res) => {
  const doors = await Door.find().sort({ number: 1 });
  res.render("index", { doors, now: new Date() });
});

// Viser en luke hvis den finnes og datoen har kommet.
app.get("/door/:number", async (req, res) => {
  const number = Number(req.params.number);
  if (!Number.isInteger(number) || number < 1 || number > 24) {
    return res.status(404).send("Luken finnes ikke.");
  }

  const door = await Door.findOne({ number });
  if (!door) return res.status(404).send("Luken finnes ikke.");
  if (door.openDate > new Date()) return res.status(403).send("Luken er ikke åpnet ennå.");

  const message = req.query.sent ? "Svaret ditt er sendt." : "";
  return res.render("door", { door, message });
});

// Lagrer et svar fra en innlogget bruker.
app.post("/door/:number/answers", requireUser, async (req, res) => {
  const number = Number(req.params.number);
  if (!Number.isInteger(number) || number < 1 || number > 24) {
    return res.status(404).send("Luken finnes ikke.");
  }

  const door = await Door.findOne({ number });

  if (!door) return res.status(404).send("Luken finnes ikke.");
  if (door.openDate > new Date()) return res.status(403).send("Luken er ikke åpnet ennå.");

  const name = String(req.body.name || "").trim();
  const text = String(req.body.answer || "").trim();
  if (!name || !text) return res.status(400).send("Fyll ut navn og svar.");

  await Answer.create({ doorNumber: number, name, email: req.user.email, text });
  return res.redirect(`/door/${number}?sent=1`);
});

// Admin-siden viser luker, svar og registrerte brukere.
app.get("/admin", requireUser, requireAdmin, async (req, res) => {
  const doors = await Door.find().sort({ number: 1 }).lean();
  const answers = await Answer.find().sort({ createdAt: -1 }).lean();
  const users = await User.find({ role: "user" }).sort({ email: 1 }).lean();
  return res.render("admin", { doors, answers, users, now: new Date() });
});

// Oppdaterer tekst, spørsmål og dato for en luke.
app.post("/admin/doors/:number", requireUser, requireAdmin, async (req, res) => {
  const number = Number(req.params.number);
  if (!Number.isInteger(number) || number < 1 || number > 24) {
    return res.status(404).send("Luken finnes ikke.");
  }

  const door = await Door.findOne({ number });
  if (!door) return res.status(404).send("Luken finnes ikke.");

  const openDate = new Date(`${req.body.openDate}T00:00:00.000Z`);
  if (Number.isNaN(openDate.getTime())) return res.status(400).send("Velg en dato.");

  door.title = req.body.title;
  door.content = req.body.content;
  door.question = req.body.question;
  door.imageUrl = req.body.imageUrl;
  door.videoUrl = req.body.videoUrl;
  door.openDate = openDate;
  await door.save();
  return res.redirect("/admin");
});

// Lagrer om et svar er riktig eller galt.
app.post("/admin/answers/:id", requireUser, requireAdmin, async (req, res) => {
  if (req.body.isCorrect !== "true" && req.body.isCorrect !== "false") {
    return res.status(400).send("Velg om svaret er riktig eller galt.");
  }

  const answer = await Answer.findById(req.params.id);
  if (!answer) return res.status(404).send("Svaret finnes ikke.");

  answer.isCorrect = req.body.isCorrect === "true";
  await answer.save();
  return res.redirect("/admin");
});

// Trekker en tilfeldig vinner blant riktige svar.
app.post("/admin/doors/:number/draw-winner", requireUser, requireAdmin, async (req, res) => {
  const number = Number(req.params.number);
  if (!Number.isInteger(number) || number < 1 || number > 24) {
    return res.status(404).send("Luken finnes ikke.");
  }

  const door = await Door.findOne({ number });
  if (!door) return res.status(404).send("Luken finnes ikke.");
  if (door.openDate > new Date()) return res.status(400).send("Luken er ikke åpnet ennå.");
  if (door.winnerName) return res.status(400).send("Det er allerede trukket en vinner.");

  const answers = await Answer.find({ doorNumber: number, isCorrect: true });
  if (answers.length === 0) return res.status(400).send("Ingen riktige svar ennå.");

  const winner = answers[Math.floor(Math.random() * answers.length)];
  door.winnerName = winner.name;
  await door.save();
  return res.redirect("/admin");
});




// Lager lukene automatisk når databasen er tom.
async function createCalendarDoors() {
  if (await Door.countDocuments() > 0) return;

  const doors = [];
  for (let number = 1; number <= 24; number++) {
    doors.push({
      number,
      title: `Luke ${number}`,
      openDate: new Date(Date.UTC(calendarYear, 11, number)),
    });
  }
  await Door.insertMany(doors);
}

// Kobler til MongoDB og starter nettsiden.
async function start() {
  if (!process.env.MONGODB_URI || !process.env.SECRET_JWT) {
    throw new Error("MONGODB_URI og SECRET_JWT må settes i .env.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  await createCalendarDoors();
  app.listen(process.env.PORT || 4000, () => {
    console.log("Julekalenderen kjører på port " + (process.env.PORT || 4000));
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Kunne ikke starte:", error);
    process.exitCode = 1;
  });
}

module.exports = app;

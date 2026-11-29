require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const DATA_DIR = path.join(ROOT_DIR, "data");
const CONTACT_EMAIL = "niazhussainwagho@gmail.com";

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "style-src": ["'self'", "https://fonts.googleapis.com"],
        "font-src": ["'self'", "https://fonts.gstatic.com"],
      },
    },
  }),
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
  }),
);
app.use(express.json({ limit: "10kb" }));

function readDataFile(fileName) {
  return fs.readFile(path.join(DATA_DIR, fileName), "utf8").then(JSON.parse);
}

function cleanText(value) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

let messageWriteQueue = Promise.resolve();

function saveMessage(message) {
  const write = messageWriteQueue.then(async () => {
    const messagesPath = path.join(DATA_DIR, "messages.json");
    const messages = JSON.parse(await fs.readFile(messagesPath, "utf8"));
    messages.push(message);
    await fs.writeFile(messagesPath, `${JSON.stringify(messages, null, 2)}\n`, "utf8");
  });
  messageWriteQueue = write.catch(() => {});
  return write;
}

app.get("/api/projects", async (req, res, next) => {
  try {
    res.json(await readDataFile("projects.json"));
  } catch (error) {
    next(error);
  }
});

app.get("/api/testimonials", async (req, res, next) => {
  try {
    res.json(await readDataFile("testimonials.json"));
  } catch (error) {
    next(error);
  }
});

app.get("/api/services", async (req, res, next) => {
  try {
    res.json(await readDataFile("services.json"));
  } catch (error) {
    next(error);
  }
});

app.get("/api/skills", async (req, res, next) => {
  try {
    res.json(await readDataFile("skills.json"));
  } catch (error) {
    next(error);
  }
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many messages. Please try again in 15 minutes." },
});

app.post("/api/contact", contactLimiter, async (req, res, next) => {
  try {
    const rawName = typeof req.body?.name === "string" ? req.body.name : "";
    const rawEmail = typeof req.body?.email === "string" ? req.body.email : "";
    const rawMessage = typeof req.body?.message === "string" ? req.body.message : "";
    const name = cleanText(rawName);
    const email = cleanText(rawEmail);
    const message = cleanText(rawMessage);

    if (!name || !email || !message) {
      return res.status(400).json({ error: "Name, email, and message are required." });
    }
    if (name.length > 100 || email.length > 254 || message.length < 10 || message.length > 5000) {
      return res.status(400).json({
        error: "Name and email must be within their limits, and message must be 10–5000 characters.",
      });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const savedMessage = {
      id: crypto.randomUUID(),
      name,
      email,
      message,
      createdAt: new Date().toISOString(),
    };
    await saveMessage(savedMessage);

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(503).json({
        saved: true,
        error: "Your message was saved, but email is not configured. Please try contacting me by email.",
      });
    }

    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });
      await transporter.sendMail({
        from: `"Portfolio contact" <${process.env.EMAIL_USER}>`,
        to: CONTACT_EMAIL,
        replyTo: email,
        subject: `Portfolio message from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
      });
    } catch (emailError) {
      console.error("Contact email delivery failed:", emailError.message);
      return res.status(502).json({
        saved: true,
        error: "Your message was saved, but the email could not be delivered. Please email me directly.",
      });
    }

    return res.status(201).json({ message: "Thanks! Your message has been sent successfully." });
  } catch (error) {
    next(error);
  }
});

app.get("/api/cv", (req, res, next) => {
  const cvPath = path.join(PUBLIC_DIR, "cv", "Niaz-CV.pdf");
  res.download(cvPath, "Niaz-CV.pdf", (error) => {
    if (error && !res.headersSent) {
      next(error);
    }
  });
});

app.use(express.static(PUBLIC_DIR));

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((error, req, res, next) => {
  console.error("Request failed:", error.message);
  if (res.headersSent) {
    return next(error);
  }
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Request body must contain valid JSON." });
  }
  return res.status(500).json({ error: "The server could not complete your request." });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Portfolio server is running at http://localhost:${PORT}`);
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.warn("Email is not configured. Add EMAIL_USER and EMAIL_PASS to .env to enable contact email.");
    }
  });
}

module.exports = app;

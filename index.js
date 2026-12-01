const express = require("express");
const cors = require("cors");
const multer = require("multer");
const Joi = require("joi");
const mongoose = require("mongoose");
require("dotenv").config();
const app = express();
app.use(express.static("public"));
app.use(express.json());
app.use(cors());

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, "./public/images/");
    },
    filename: (req, file, cb) => {
      cb(null, file.originalname);
    },
  });

const upload = multer({ storage: storage });

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("connected to mongodb");
    })
    .catch((error) => {
        console.log("couldn't connect to mongodb", error);
    });

const monumentSchema = new mongoose.Schema({
    name: String,
    img_name: String,
    img_alt: String,
    section: String,
    category: String,
    filters: [String],
    badges: [String],
    description: String,
    hours: String,
    metro: String,
    tickets: String,
    time_needed: String,
    callouts: [String],
    link: {
        text: String,
        url: String
    }
});

const Monument = mongoose.model("Monument", monumentSchema);

//index.html and the images are in the public folder, so the home page of
//the server shows the api requests and the pictures are at /images/<img_name>
app.get("/api/monuments", async (req, res) => {
    const monuments = await Monument.find();
    res.send(monuments);
});

app.post("/api/monuments", upload.single("image"), async (req, res) => {
    const result = validateMonument(req.body);
    if (result.error) {
        console.log("Error. Server side validation failed.");
        res.status(400).send(result.error.details[0].message);
        return;
    }

    if (!req.file) {
        res.status(400).send("A photo of the stop is required");
        return;
    }

    // mongodb makes the _id now
    const monument = new Monument({
        name: req.body.name.trim(),
        img_name: req.file.filename,
        img_alt: req.body.name.trim(),
        section: "district",
        category: req.body.category,
        filters: [],
        description: req.body.description.trim(),
        hours: req.body.hours.trim(),
        tickets: req.body.tickets.trim(),
        time_needed: req.body.time_needed.trim()
    });

    const saved = await monument.save();
    res.status(200).send(saved);
});

app.put("/api/monuments/:id", upload.single("image"), async (req, res) => {
    // an id that is not shaped like a mongodb _id can't be a stop
    if (!mongoose.isValidObjectId(req.params.id)) {
        res.status(404).send("That stop was not found");
        return;
    }

    const monument = await Monument.findById(req.params.id);

    if (!monument) {
        res.status(404).send("That stop was not found");
        return;
    }

    const result = validateMonument(req.body);
    if (result.error) {
        res.status(400).send(result.error.details[0].message);
        return;
    }

    monument.name = req.body.name.trim();
    monument.category = req.body.category;
    monument.description = req.body.description.trim();
    monument.hours = req.body.hours.trim();
    monument.tickets = req.body.tickets.trim();
    monument.time_needed = req.body.time_needed.trim();

    // the photo is only changed when a new one was sent
    if (req.file) {
        monument.img_name = req.file.filename;
        monument.img_alt = monument.name;
    }

    const saved = await monument.save();
    res.status(200).send(saved);
});

app.delete("/api/monuments/:id", async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        res.status(404).send("That stop was not found");
        return;
    }

    const monument = await Monument.findByIdAndDelete(req.params.id);

    if (!monument) {
        res.status(404).send("That stop was not found");
        return;
    }

    res.status(200).send(monument);
});

const validateMonument = (monument) => {
    const schema = Joi.object({
        _id: Joi.allow(""),
        name: Joi.string().trim().min(3).max(60).required(),
        category: Joi.string().valid("PRESIDENTIAL", "WAR MEMORIAL", "IMPORTANT FIGURES", "MILITARY").required(),
        description: Joi.string().trim().min(10).max(200).required(),
        hours: Joi.string().trim().min(3).max(40).required(),
        tickets: Joi.string().trim().min(2).max(40).required(),
        time_needed: Joi.string().trim().min(2).max(30).required()
    });
    return schema.validate(monument);
};

//listen for incoming request
//Render picks the port for us, locally it is 3001
const port = process.env.PORT || 3001;
app.listen(port, () => {
    console.log("Server is running on port " + port);
});


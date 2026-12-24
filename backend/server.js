const express = require("express");
const cors = require("cors");
const connectDB = require("./src/config/db");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

connectDB();

app.get("/", (req, res) => {
    res.send("Welcome to AllKart!");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`AllKart server running on port ${PORT}`);
});
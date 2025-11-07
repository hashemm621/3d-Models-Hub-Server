const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const admin = require("firebase-admin");
require("dotenv").config();
const serviceAccount = require("./model-hub-firebase-adminsdk_key.json");
const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// firebase admin key setup
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@simple-crud-2.ahrgsbv.mongodb.net/?appName=simple-crud-2`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

app.get("/", (req, res) => {
  res.send("3D Model Hub is running on server...");
});

// middleware verification key
const middleware = async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization) {
    return res.status(401).send({
      message: "unauthorized access. Token not found",
    });
  }
  const token = authorization.split(" ")[1];

  try {
    await admin.auth().verifyIdToken(token);
    next();
  } catch (error) {
    res.status(401).send({
      message: "Unauthorized access",
    });
  }
};
async function run() {
  try {
    // await client.connect();

    const db = client.db("model-hub-db");
    const modelsCollection = db.collection("models");
    const downloadCollection = db.collection("downloads");

    // ✅ 1. GET All Models
    app.get("/models", async (req, res) => {
      const result = await modelsCollection.find().toArray();
      res.send(result);
    });

    //  (req,res,next) =>{
    //   console.log("Iam from middleware");
    //   res.send('iam here from middleware')
    //   next()
    // },

    // ✅ 2. GET Single Model by ID
    app.get("/models/:id", middleware, async (req, res) => {
      const { id } = req.params;
      if (!ObjectId.isValid(id)) {
        return res.status(400).send({ error: "Invalid ID format" });
      }
      const result = await modelsCollection.findOne({ _id: new ObjectId(id) });
      res.send(result);
    });

    // ✅ 3. POST Create New Model
    app.post("/models", middleware, async (req, res) => {
      const data = req.body;
      const result = await modelsCollection.insertOne(data);
      res.send({ success: true, result });
    });

    // ✅ 4. PUT Update Model
    app.put("/models/:id", middleware, async (req, res) => {
      const { id } = req.params;
      const data = req.body;
      if (!ObjectId.isValid(id)) {
        return res.status(400).send({ error: "Invalid ID format" });
      }

      const result = await modelsCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: data }
      );
      res.send({ success: true, result });
    });

    // ✅ 5. DELETE Model
    app.delete("/models/:id", middleware, async (req, res) => {
      const { id } = req.params;
      if (!ObjectId.isValid(id)) {
        return res.status(400).send({ error: "Invalid ID format" });
      }

      const result = await modelsCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send({ success: true, result });
    });

    // ✅ 6. GET Latest 6 Models
    app.get("/latest-models", async (req, res) => {
      const result = await modelsCollection
        .find()
        .sort({ created_at: -1 })
        .limit(6)
        .toArray();
      res.send(result);
    });

    app.get("/my-models", middleware, middleware, async (req, res) => {
      const email = req.query.email;
      const result = await modelsCollection
        .find({ created_by: email })
        .toArray();
      res.send(result);
    });

    app.post("/downloads/:id", middleware, async (req, res) => {
      const data = req.body;
      const id = req.params.id;
      const result = await downloadCollection.insertOne(data);
      const filter = { _id: new ObjectId(id) };
      const update = {
        $inc: {
          downloads: 1,
        },
      };
      const downloadCount = await modelsCollection.updateOne(filter, update);
      res.send(result, downloadCount);
    });

    app.get("/my-downloads", middleware, middleware, async (req, res) => {
      const email = req.query.email;
      if (!email)
        return res.status(400).send({ message: "Email query missing" });

      const result = await downloadCollection
        .find({ downloaded_by: email })
        .toArray();
      res.send(result);
    });

    app.get("/search", async (req, res) => {
      const search_text = req.query.search;
      const result = await modelsCollection
        .find({ name: { $regex: search_text, $options: "i" } })
        .toArray();
      res.send(result);
    });

    // await client.db("admin").command({ ping: 1 });
    console.log("✅ MongoDB Connected Successfully!");
  } finally {
  }
}

run().catch(console.dir);

app.listen(port, () => {
  console.log(`🚀 3D Model Hub is running on port: ${port}`);
});

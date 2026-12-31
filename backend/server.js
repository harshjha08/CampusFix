import express from "express";
import db from "./config/db.js";
const app = express();
const port = 3000;
app.use(express.json());

async function testConnection() {
  const connection = await db.getConnection();
  console.log("MySQL connected successfully");
  connection.release();
}
testConnection();
// Get all users
app.get("/users", async (req, res) => {
  const [result] = await db.execute("SELECT * FROM users");
  res.json(result);
});
// Create a new user
app.post("/users", async (req, res) => {
  try {
    const { user_name, email, mobile, role, password_hash } = req.body;
    if (!user_name || !email || !mobile || !role || !password_hash) {
      res.status(400).json({
        message: "Bad Request",
      });
      return;
    }
    const [result] = await db.execute(
      "INSERT INTO users (user_name, email, mobile, role, password_hash) values (?,?,?,?,?)",
      [user_name, email, mobile, role, password_hash],
    );
    res.status(201).json({
      message: "user created succesfully",
      userId: result.insertId,
    });
  } catch (error) {
    console.error(error);
    if (error.code === "ER_DUP_ENTRY") {
      res.status(409).json({
        message: "Email already exists",
      });
    } else {
      res.status(500).json({
        message: "Internal Server Error",
      });
    }
  }
});
// Get a user by ID
app.get("/users/:id", async (req, res) => {
  const userId = req.params.id;
  try {
    const [result] = await db.execute(
      "SELECT user_id, user_name, email, mobile, role FROM users WHERE user_id = ?",
      [userId],
    );
    if (result.length === 0) {
      res.status(404).json({
        message: "User not found",
      });
      return;
    }
    res.json(result[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Internal Server Error",
    });
  }
});
// Update a user by ID
app.put("/users/:id", async (req, res) => {
  const userId = req.params.id;
  const { user_name, email, mobile, role } = req.body;

  try {
    // 1. Validate required fields
    if (!user_name || !email || !mobile || !role) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    // 2. Check whether user exists
    const [existingUser] = await db.execute(
      "SELECT user_id FROM users WHERE user_id = ?",
      [userId]
    );

    if (existingUser.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // 3. Update user details
    await db.execute(
      "UPDATE users SET user_name = ?, email = ?, mobile = ?, role = ? WHERE user_id = ?",
      [user_name, email, mobile, role, userId]
    );

    // 4. Send success response
    res.status(200).json({
      message: "User updated successfully",
    });

  } catch (error) {
    console.error(error);

    if (error.code === "ER_DUP_ENTRY") {
      res.status(409).json({
        message: "Email already exists",
      });
    } else {
      res.status(500).json({
        message: "Internal Server Error",
      });
    }
  }
});
// delete a specific user
app.delete("/users/:id", async(req,res) => {
  try {
    const userId = req.params.id;
    const [existingUser] = await db.execute(
      "SELECT user_id, user_name, email, mobile, role FROM users WHERE user_id = ?",
      [userId],
    );
    if (existingUser.length === 0) {
      res.status(404).json({
        message: "User not found",
      });
      return;
    }
    const [deleteResult] = await db.execute("DELETE FROM users where user_id = ?", [userId]);
    res.status(200).json({
      message : "Deleted Successfully"
    });
  }catch (error){
    console.error(error);
    res.status(500).json({
      message : "Internal Server Error"
    })
  }
});
// sending data
app.post("/complaints", (req, res) => {
  const complaintData = req.body;
  if (
    !complaintData.title ||
    !complaintData.description ||
    !complaintData.location
  ) {
    res.status(400).send("Bad Request");
  }
  res.status(201).send(complaintData);
});
app.put("/complaints/:id", (req, res) => {
  const complaintId = req.params.id;
  const UpdatedData = req.body;
  res.send({
    id: complaintId,
    updatedComplaint: UpdatedData,
  });
});
app.patch("/complaints/:id", (req, res) => {
  const complaintId = req.params.id;
  const updatedData = req.body.location;
  res.send({
    id: complaintId,
    location: updatedData,
  });
});
app.delete("/complaints/:id", (req, res) => {
  const complaintId = req.params.id;
  res.send("Complaint Id " + complaintId + "Deleted Successfully");
});
// reading data
app.get("/complaints/:id", (req, res) => {
  res.send(req.params.id);
});
app.get("/complaints", (req, res) => {
  const status = req.query.status;
  res.send(status);
});
app.get("/", (req, res) => {
  res.send("Welcome to the CampusFix");
});
app.get("/about", (req, res) => {
  res.send("CampusFix is a campus issue management platform");
});
//running server
app.listen(port, () => {
  console.log("CampusFix Server is running on port " + port);
});

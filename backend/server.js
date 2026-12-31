import express from "express";
import db from "./config/db.js";

const app = express();
const port = 3000;

app.use(express.json());


// ==========================================
// DATABASE CONNECTION
// ==========================================

async function testConnection() {
  const connection = await db.getConnection();
  console.log("MySQL connected successfully");
  connection.release();
}

testConnection();


// ==========================================
// USER APIs
// ==========================================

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
    if (!user_name || !email || !mobile || !role) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    const [existingUser] = await db.execute(
      "SELECT user_id FROM users WHERE user_id = ?",
      [userId]
    );

    if (existingUser.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    await db.execute(
      "UPDATE users SET user_name = ?, email = ?, mobile = ?, role = ? WHERE user_id = ?",
      [user_name, email, mobile, role, userId]
    );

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


// Delete a specific user
app.delete("/users/:id", async (req, res) => {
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

    const [deleteResult] = await db.execute(
      "DELETE FROM users where user_id = ?",
      [userId],
    );

    res.status(200).json({
      message: "Deleted Successfully",
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Internal Server Error",
    });
  }
});


// ==========================================
// COMPLAINT APIs
// ==========================================

// Create a new complaint
app.post("/complaints", async (req, res) => {
  try {
    const { user_id, title, description, complaint_type, location } = req.body;

    if (!user_id || !title || !description || !complaint_type || !location) {
      res.status(400).send("Bad Request");
      return;
    }

    const [result] = await db.execute(
      "INSERT INTO complaints (user_id, title, description, complaint_type, location) VALUES (?, ?, ?, ?, ?)",
      [user_id, title, description, complaint_type, location]
    );

    res.status(201).json({
      message: "Complaint Submitted successfully",
      complaintId: result.insertId
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Internal Server Error"
    });
  }
});

// Get all complaints
// app.get("/complaints", async (req,res) => {
//   try {
//     const [result] = await db.execute("SELECT * FROM complaints");
//     res.json(result);
//   } catch (error){
//     console.error(error);
//     res.status(500).json({
//       message : "Internal Server Error"
//     });
//   }
// });

// get complaint by Id
app.get("/complaints/:id", async(req,res) => {
  try {
    const complaintId = req.params.id;
    const [result] = await db.execute("SELECT * FROM complaints WHERE complaint_id = ?", [complaintId]);
    if(result.length == 0){
      res.status(404).json({
        message : "Complaint not found"
      });
      return;
    }
    res.json(result[0]);
  }catch (error){
    console.error(error);
    res.status(500).json({
      message : "Internal Server Error"
    });
  }
})
// get all complaints or  by status
app.get("/complaints", async (req, res) => {
  try {
    const status  = req.query.status;
    console.log("Requested status:", status);
    if (status) {
      const [result] = await db.execute(
      "SELECT * FROM complaints WHERE status = ?",
      [status]
    );
    res.json(result);
    }else{
      const [result] = await db.execute("SELECT * FROM complaints");
      res.json(result);
    }
    
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message : "Internal Server Error"
    })
  }
});
// ==========================================
// GENERAL ROUTES
// ==========================================

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to the CampusFix");
});


// About route
app.get("/about", (req, res) => {
  res.send("CampusFix is a campus issue management platform");
});


// ==========================================
// RUNNING SERVER
// ==========================================

app.listen(port, () => {
  console.log("CampusFix Server is running on port " + port);
});

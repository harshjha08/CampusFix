import express from "express";
import db from "./config/db.js";
import { hashPassword, verifyPassword } from "./utils/password.js";
import "dotenv/config";
import jwt from "jsonwebtoken";
import { authMiddleware } from "./middleware/authMiddleware.js";
import { authorizeRole } from "./middleware/authorizeRole.js";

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
    const { user_name, email, mobile, password } = req.body;

    if (
      !user_name ||
      !email ||
      !mobile ||
      typeof password !== "string" ||
      !password
    ) {
      res.status(400).json({ message: "All fields are required" });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({
        message: "Password must be at least 8 characters long",
      });
      return;
    }
    const password_hash = await hashPassword(password);

    const [result] = await db.execute(
      "INSERT INTO users (user_name, email, mobile, role, password_hash) values (?,?,?,?,?)",
      [user_name, email, mobile, "student", password_hash],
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
      [userId],
    );

    if (existingUser.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    await db.execute(
      "UPDATE users SET user_name = ?, email = ?, mobile = ?, role = ? WHERE user_id = ?",
      [user_name, email, mobile, role, userId],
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

// User Login
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || typeof password !== "string" || !password) {
      res.status(400).json({
        message: "Email and password are required",
      });
      return;
    }
    const [result] = await db.execute(
      "SELECT user_id, user_name, email, mobile, role, password_hash FROM users WHERE email = ?",
      [email],
    );
    if (result.length === 0) {
      res.status(401).json({
        message: "Invalid email or password",
      });
      return;
    }
    const isPasswordValid = await verifyPassword(
      password,
      result[0].password_hash,
    );

    if (!isPasswordValid) {
      res.status(401).json({
        message: "Invalid email or password",
      });
      return;
    }
    const token = jwt.sign(
      {
        user_id: result[0].user_id,
        role: result[0].role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN,
      },
    );
    res.status(200).json({
      message: "Login successful",
      token: token,
      user: {
        user_id: result[0].user_id,
        user_name: result[0].user_name,
        email: result[0].email,
        mobile: result[0].mobile,
        role: result[0].role,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Internal Server Error",
    });
  }
});

app.get("/protected", authMiddleware, (req, res) => {
  res.status(200).json({
    message: "You have accessed a protected route",
    user: req.user,
  });
});
app.get("/admin-test", authMiddleware, authorizeRole("admin"), (req, res) => {
  res.status(200).json({
    message: "Welcome Admin! Access granted.",
  });
});
// ==========================================
// COMPLAINT APIs
// ==========================================

// Create a new complaint
// Create a new complaint

app.post(
  "/complaints",
  authMiddleware,
  authorizeRole("student"),
  async (req, res) => {
    let connection;

    try {
      const { title, description, complaint_type, location } = req.body;

      // Validate required fields
      if (!title || !description || !complaint_type || !location) {
        res.status(400).json({
          message: "All fields are required",
        });
        return;
      }

      // Get logged-in user's ID from JWT
      const user_id = req.user.user_id;

      // Get database connection
      connection = await db.getConnection();

      // Start transaction
      await connection.beginTransaction();

      // Insert complaint
      const [result] = await connection.execute(
        `INSERT INTO complaints
        (user_id, title, description, complaint_type, location)
        VALUES (?, ?, ?, ?, ?)`,
        [user_id, title, description, complaint_type, location],
      );

      const complaintId = result.insertId;

      // Insert initial complaint history
      await connection.execute(
        `INSERT INTO complaint_history
        (complaint_id, old_status, new_status, changed_by, remarks)
        VALUES (?, NULL, 'Submitted', ?, ?)`,
        [complaintId, user_id, "Complaint submitted successfully."],
      );

      // Commit transaction
      await connection.commit();

      res.status(201).json({
        message: "Complaint submitted successfully",
        complaintId: complaintId,
      });
    } catch (error) {
      console.error(error);

      if (connection) {
        await connection.rollback();
      }

      res.status(500).json({
        message: "Internal Server Error",
      });
    } finally {
      if (connection) {
        connection.release();
      }
    }
  },
);

// get complaint by Id
app.get("/complaints/:id", authMiddleware, async (req, res) => {
  try {
    const complaintId = req.params.id;
    const { user_id, role } = req.user;

    const [result] = await db.execute(
      "SELECT * FROM complaints WHERE complaint_id = ?",
      [complaintId],
    );

    if (result.length === 0) {
      res.status(404).json({
        message: "Complaint not found",
      });
      return;
    }

    const complaint = result[0];

    // Student can only view their own complaints
    if (role === "student" && complaint.user_id !== user_id) {
      res.status(403).json({
        message: "You can only view your own complaints",
      });
      return;
    }

    // Staff can only view complaints assigned to them
    if (role === "staff" && complaint.assigned_to !== user_id) {
      res.status(403).json({
        message: "You can only view complaints assigned to you",
      });
      return;
    }

    // Only admin, student and staff are allowed
    if (!["admin", "student", "staff"].includes(role)) {
      res.status(403).json({
        message: "You do not have permission to access this resource",
      });
      return;
    }

    res.status(200).json(complaint);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Internal Server Error",
    });
  }
});
app.get("/complaints", authMiddleware, async (req, res) => {
  try {
    const { user_id, role } = req.user;
    const { status } = req.query;

    let sql = "SELECT * FROM complaints";
    let params = [];

    // Role-based filtering
    if (role === "student") {
      sql += " WHERE user_id = ?";
      params.push(user_id);
    } else if (role === "staff") {
      sql += " WHERE assigned_to = ?";
      params.push(user_id);
    } else if (role !== "admin") {
      res.status(403).json({
        message: "You do not have permission to access this resource",
      });
      return;
    }

    // Optional status filtering
    if (status) {
      sql += params.length > 0 ? " AND status = ?" : " WHERE status = ?";
      params.push(status);
    }

    const [result] = await db.execute(sql, params);

    res.status(200).json(result);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Internal Server Error",
    });
  }
});


// Admin reviews a complaint
app.patch(
  "/complaints/:id/review",
  authMiddleware,
  authorizeRole("admin"),
  async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
      const complaintId = req.params.id;
      const adminId = req.user.user_id;

      connection = await db.getConnection();

      await connection.beginTransaction();
      transactionStarted = true;

      // Lock complaint row
      const [existingComplaint] = await connection.execute(
        `SELECT status
         FROM complaints
         WHERE complaint_id = ?
         FOR UPDATE`,
        [complaintId],
      );

      if (existingComplaint.length === 0) {
        await connection.rollback();
        transactionStarted = false;

        res.status(404).json({
          message: "Complaint not found",
        });
        return;
      }

      const oldStatus = existingComplaint[0].status;

      // Only Submitted complaints can be reviewed
      if (oldStatus !== "Submitted") {
        await connection.rollback();
        transactionStarted = false;

        res.status(400).json({
          message: "Only submitted complaints can be reviewed",
        });
        return;
      }

      // Update complaint status
      await connection.execute(
        `UPDATE complaints
         SET status = 'Under Review'
         WHERE complaint_id = ?`,
        [complaintId],
      );

      // Insert complaint history
      await connection.execute(
        `INSERT INTO complaint_history
         (complaint_id, old_status, new_status, changed_by, remarks)
         VALUES (?, ?, 'Under Review', ?, ?)`,
        [
          complaintId,
          oldStatus,
          adminId,
          "Complaint reviewed by admin.",
        ],
      );

      await connection.commit();
      transactionStarted = false;

      res.status(200).json({
        message: "Complaint moved to Under Review successfully",
      });

    } catch (error) {
      console.error(error);

      if (connection && transactionStarted) {
        await connection.rollback();
      }

      res.status(500).json({
        message: "Internal Server Error",
      });

    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);


app.patch(
  "/complaints/:id/assign",
  authMiddleware,
  authorizeRole("admin"),
  async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
      const complaintId = req.params.id;
      const adminId = req.user.user_id;
      const { staff_id, remarks } = req.body;

      // Validate staff ID
      if (!Number.isInteger(staff_id) || staff_id <= 0) {
        res.status(400).json({
          message: "Valid staff_id is required",
        });
        return;
      }

      // Validate optional remarks
      if (
        remarks !== undefined &&
        (typeof remarks !== "string" || !remarks.trim())
      ) {
        res.status(400).json({
          message: "Remarks must be a non-empty string",
        });
        return;
      }

      const historyRemarks = remarks
        ? remarks.trim()
        : "Complaint assigned to staff by admin.";

      connection = await db.getConnection();

      await connection.beginTransaction();
      transactionStarted = true;

      // Lock complaint row
      const [existingComplaint] = await connection.execute(
        `SELECT status
         FROM complaints
         WHERE complaint_id = ?
         FOR UPDATE`,
        [complaintId],
      );

      if (existingComplaint.length === 0) {
        await connection.rollback();
        transactionStarted = false;

        res.status(404).json({
          message: "Complaint not found",
        });
        return;
      }

      const oldStatus = existingComplaint[0].status;

      if (oldStatus !== "Under Review") {
        await connection.rollback();
        transactionStarted = false;

        res.status(400).json({
          message: "Only complaints under review can be assigned",
        });
        return;
      }

      // Verify staff account
      const [staffResult] = await connection.execute(
        `SELECT user_id, availability_status
         FROM users
         WHERE user_id = ? AND role = 'staff'`,
        [staff_id],
      );

      if (staffResult.length === 0) {
        await connection.rollback();
        transactionStarted = false;

        res.status(400).json({
          message: "Invalid staff member",
        });
        return;
      }

      // Staff on leave cannot receive new assignments
      if (staffResult[0].availability_status === "On Leave") {
        await connection.rollback();
        transactionStarted = false;

        res.status(400).json({
          message: "Cannot assign complaint to staff who is on leave",
        });
        return;
      }

      // Assign complaint
      await connection.execute(
        `UPDATE complaints
         SET assigned_to = ?, status = 'Assigned'
         WHERE complaint_id = ?`,
        [staff_id, complaintId],
      );

      // Insert complaint history
      await connection.execute(
        `INSERT INTO complaint_history
         (complaint_id, old_status, new_status, changed_by, remarks)
         VALUES (?, ?, 'Assigned', ?, ?)`,
        [complaintId, oldStatus, adminId, historyRemarks],
      );

      await connection.commit();
      transactionStarted = false;

      res.status(200).json({
        message: "Complaint assigned successfully",
        complaintId: Number(complaintId),
        assignedTo: staff_id,
        status: "Assigned",
      });

    } catch (error) {
      console.error(error);

      if (connection && transactionStarted) {
        await connection.rollback();
      }

      res.status(500).json({
        message: "Internal Server Error",
      });

    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);


app.patch(
  "/complaints/:id/withdraw",
  authMiddleware,
  authorizeRole("student"),
  async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
      const complaintId = req.params.id;
      const user_id = req.user.user_id;
      const { reason } = req.body;

      // Validate withdrawal reason
      if (typeof reason !== "string" || !reason.trim()) {
        res.status(400).json({
          message: "Withdrawal reason is required",
        });
        return;
      }

      const wordCount = reason.trim().split(/\s+/).length;

      if (wordCount < 15 || wordCount > 300) {
        res.status(400).json({
          message: "Reason must be between 15 and 300 words",
        });
        return;
      }

      connection = await db.getConnection();

      await connection.beginTransaction();
      transactionStarted = true;

      // Lock complaint row to prevent concurrent withdrawals
      const [existingComplaint] = await connection.execute(
        `SELECT user_id, status
         FROM complaints
         WHERE complaint_id = ?
         FOR UPDATE`,
        [complaintId],
      );

      if (existingComplaint.length === 0) {
        await connection.rollback();
        transactionStarted = false;

        res.status(404).json({
          message: "Complaint not found",
        });
        return;
      }

      const complaint = existingComplaint[0];

      // Check complaint ownership
      if (complaint.user_id !== user_id) {
        await connection.rollback();
        transactionStarted = false;

        res.status(403).json({
          message: "You are not authorized to withdraw this complaint",
        });
        return;
      }

      // Check whether complaint can be withdrawn
      if (
        complaint.status !== "Submitted" &&
        complaint.status !== "Under Review"
      ) {
        await connection.rollback();
        transactionStarted = false;

        res.status(400).json({
          message: "Complaint cannot be withdrawn",
        });
        return;
      }

      // Update complaint status
      await connection.execute(
        `UPDATE complaints
         SET status = 'Withdrawn'
         WHERE complaint_id = ?`,
        [complaintId],
      );

      // Insert complaint history
      await connection.execute(
        `INSERT INTO complaint_history
         (complaint_id, old_status, new_status, changed_by, remarks)
         VALUES (?, ?, 'Withdrawn', ?, ?)`,
        [complaintId, complaint.status, user_id, reason.trim()],
      );

      await connection.commit();
      transactionStarted = false;

      res.status(200).json({
        message: "Complaint withdrawn successfully",
      });

    } catch (error) {
      console.error(error);

      if (connection && transactionStarted) {
        await connection.rollback();
      }

      res.status(500).json({
        message: "Internal Server Error",
      });

    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);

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

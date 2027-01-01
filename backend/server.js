import express from "express";
import cors from "cors";
import db from "./config/db.js";
import { hashPassword, verifyPassword } from "./utils/password.js";
import "dotenv/config";
import jwt from "jsonwebtoken";
import { authMiddleware } from "./middleware/authMiddleware.js";
import { authorizeRole } from "./middleware/authorizeRole.js";

const app = express();
app.use(
  cors({
    origin: "http://127.0.0.1:5500",
  }),
);

app.use(express.json());
const port = 3000;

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

app.get(
    "/users",
    authMiddleware,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            const [users] = await db.execute(
                `SELECT
                    user_id,
                    user_name,
                    email,
                    mobile,
                    role,
                    availability_status
                 FROM users`
            );

            return res.status(200).json({
                message: "Users fetched successfully",
                total_users: users.length,
                users: users
            });

        } catch (error) {
            console.error("Get Users Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }
);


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
app.get(
  "/users/:id",
  authMiddleware,
  authorizeRole("admin"),
  async (req, res) => {
    const userId = req.params.id;

    try {
      if (!/^\d+$/.test(userId) || Number(userId) <= 0) {
        return res.status(400).json({
          message: "Invalid user ID",
        });
      }

      const [result] = await db.execute(
        `SELECT
          user_id,
          user_name,
          email,
          mobile,
          role,
          availability_status
         FROM users
         WHERE user_id = ?`,
        [userId]
      );

      if (result.length === 0) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      return res.status(200).json({
        message: "User fetched successfully",
        user: result[0],
      });

    } catch (error) {
      console.error("Get User Error:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


// Update a user by ID
app.put(
  "/users/:id",
  authMiddleware,
  authorizeRole("admin"),
  async (req, res) => {
    const userId = req.params.id;
    const { user_name, email, mobile, role } = req.body;

    try {
      if (!user_name || !email || !mobile || !role) {
        return res.status(400).json({
          message: "All fields are required",
        });
      }

      if (!["student", "admin", "staff"].includes(role)) {
        return res.status(400).json({
          message: "Invalid user role",
        });
      }

      if (!/^\d+$/.test(userId) || Number(userId) <= 0) {
        return res.status(400).json({
          message: "Invalid user ID",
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
        `UPDATE users
         SET user_name = ?, email = ?, mobile = ?, role = ?
         WHERE user_id = ?`,
        [user_name, email, mobile, role, userId]
      );

      return res.status(200).json({
        message: "User updated successfully",
      });

    } catch (error) {
      console.error("Update User Error:", error);

      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          message: "Email already exists",
        });
      }

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);



// Delete a specific user
app.delete(
  "/users/:id",
  authMiddleware,
  authorizeRole("admin"),
  async (req, res) => {
    try {
      const userId = req.params.id;

      if (!/^\d+$/.test(userId) || Number(userId) <= 0) {
        return res.status(400).json({
          message: "Invalid user ID",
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
        "DELETE FROM users WHERE user_id = ?",
        [userId]
      );

      return res.status(200).json({
        message: "User deleted successfully",
      });

    } catch (error) {
      console.error("Delete User Error:", error);

      if (error.code === "ER_ROW_IS_REFERENCED_2") {
        return res.status(409).json({
          message: "Cannot delete this user because related records exist",
        });
      }

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


// ==========================================
// AUTHENTICATION APIs
// ==========================================

// User login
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

// Admin-only route used to verify role-based access.
app.get("/admin-test", authMiddleware, authorizeRole("admin"), (req, res) => {
  res.status(200).json({
    message: "Welcome Admin! Access granted.",
  });
});
// ==========================================
// COMPLAINT APIs
// ==========================================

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

// Get a complaint by ID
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


// ==========================================
// ADMIN COMPLAINT WORKFLOW
// ==========================================

// Move a submitted complaint into review.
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


// Assign a reviewed complaint to a staff member.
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


// ==========================================
// STAFF COMPLAINT WORKFLOW
// ==========================================

app.patch(
    "/complaints/:id/accept",
    authMiddleware,
    authorizeRole("staff"),
    async (req, res) => {

        const complaintId = Number(req.params.id);
        const staffId = req.user.user_id;

        if (!Number.isInteger(complaintId) || complaintId <= 0) {
            return res.status(400).json({
                message: "Invalid complaint ID"
            });
        }

        let connection;

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // 1. Lock complaint row
            const [complaints] = await connection.execute(
                `SELECT complaint_id, assigned_to, status
                 FROM complaints
                 WHERE complaint_id = ?
                 FOR UPDATE`,
                [complaintId]
            );

            if (complaints.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    message: "Complaint not found"
                });
            }

            const complaint = complaints[0];

            // 2. Verify complaint assignment
            if (complaint.assigned_to !== staffId) {
                await connection.rollback();
                return res.status(403).json({
                    message: "This complaint is not assigned to you"
                });
            }

            // 3. Check current complaint status
            if (complaint.status !== "Assigned") {
                await connection.rollback();
                return res.status(400).json({
                    message: "Only assigned complaints can be accepted"
                });
            }

            // 4. Check staff availability
            const [staff] = await connection.execute(
                `SELECT availability_status
                 FROM users
                 WHERE user_id = ? AND role = 'staff'`,
                [staffId]
            );

            if (staff.length === 0) {
                await connection.rollback();
                return res.status(403).json({
                    message: "Staff account not found"
                });
            }

            if (staff[0].availability_status === "On Leave") {
                await connection.rollback();
                return res.status(400).json({
                    message: "You cannot accept complaints while on leave"
                });
            }

            // 5. Update complaint status
            await connection.execute(
                `UPDATE complaints
                 SET status = 'In Progress'
                 WHERE complaint_id = ?`,
                [complaintId]
            );

            // 6. Insert complaint history
            await connection.execute(
                `INSERT INTO complaint_history
                 (complaint_id, old_status, new_status, changed_by, remarks)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    complaintId,
                    "Assigned",
                    "In Progress",
                    staffId,
                    "Complaint accepted by assigned staff."
                ]
            );

            await connection.commit();

            return res.status(200).json({
                message: "Complaint accepted successfully",
                complaintId: complaintId,
                status: "In Progress"
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            console.error("Accept Complaint Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);



app.patch(
    "/complaints/:id/complete",
    authMiddleware,
    authorizeRole("staff"),
    async (req, res) => {

        const complaintId = Number(req.params.id);
        const staffId = req.user.user_id;
        const { remarks } = req.body;

        if (!Number.isInteger(complaintId) || complaintId <= 0) {
            return res.status(400).json({
                message: "Invalid complaint ID"
            });
        }

        if (
            typeof remarks !== "string" ||
            remarks.trim().split(/\s+/).filter(Boolean).length < 5 ||
            remarks.trim().split(/\s+/).filter(Boolean).length > 100
        ) {
            return res.status(400).json({
                message: "Completion remarks must contain 5 to 100 words"
            });
        }

        let connection;

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // 1. Lock complaint row
            const [complaints] = await connection.execute(
                `SELECT complaint_id, assigned_to, status
                 FROM complaints
                 WHERE complaint_id = ?
                 FOR UPDATE`,
                [complaintId]
            );

            if (complaints.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    message: "Complaint not found"
                });
            }

            const complaint = complaints[0];

            // 2. Verify assigned staff
            if (complaint.assigned_to !== staffId) {
                await connection.rollback();
                return res.status(403).json({
                    message: "This complaint is not assigned to you"
                });
            }

            // 3. Verify current status
            if (complaint.status !== "In Progress") {
                await connection.rollback();
                return res.status(400).json({
                    message: "Only in-progress complaints can be completed"
                });
            }

            // 4. Update complaint status
            await connection.execute(
                `UPDATE complaints
                 SET status = 'Sent for Review'
                 WHERE complaint_id = ?`,
                [complaintId]
            );

            // 5. Insert history
            await connection.execute(
                `INSERT INTO complaint_history
                 (complaint_id, old_status, new_status, changed_by, remarks)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    complaintId,
                    "In Progress",
                    "Sent for Review",
                    staffId,
                    remarks.trim()
                ]
            );

            await connection.commit();

            return res.status(200).json({
                message: "Complaint sent for review successfully",
                complaintId: complaintId,
                status: "Sent for Review"
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            console.error("Complete Complaint Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// ==========================================
// ADMIN RESOLUTION REVIEW
// ==========================================

app.patch(
    "/complaints/:id/approve",
    authMiddleware,
    authorizeRole("admin"),
    async (req, res) => {

        const complaintId = Number(req.params.id);
        const adminId = req.user.user_id;
        const { decision, remarks } = req.body;

        // 1. Validate complaint ID
        if (!Number.isInteger(complaintId) || complaintId <= 0) {
            return res.status(400).json({
                message: "Invalid complaint ID"
            });
        }

        // 2. Validate decision
        if (!["approve", "rework"].includes(decision)) {
            return res.status(400).json({
                message: "Decision must be approve or rework"
            });
        }

        // 3. Validate mandatory remarks (5-100 words)
        const wordCount = typeof remarks === "string"
            ? remarks.trim().split(/\s+/).filter(Boolean).length
            : 0;

        if (wordCount < 5 || wordCount > 100) {
            return res.status(400).json({
                message: "Remarks must contain 5 to 100 words"
            });
        }

        let connection;

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // 4. Lock complaint row
            const [complaints] = await connection.execute(
                `SELECT complaint_id, assigned_to, status
                 FROM complaints
                 WHERE complaint_id = ?
                 FOR UPDATE`,
                [complaintId]
            );

            if (complaints.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    message: "Complaint not found"
                });
            }

            const complaint = complaints[0];

            // 5. Verify current status
            if (complaint.status !== "Sent for Review") {
                await connection.rollback();
                return res.status(400).json({
                    message: "Only complaints sent for review can be reviewed"
                });
            }

            // 6. Determine new status
            const newStatus = decision === "approve"
                ? "Resolved"
                : "In Progress";

            // 7. Update complaint
            await connection.execute(
                `UPDATE complaints
                 SET status = ?
                 WHERE complaint_id = ?`,
                [newStatus, complaintId]
            );

            // 8. Insert history
            await connection.execute(
                `INSERT INTO complaint_history
                 (complaint_id, old_status, new_status, changed_by, remarks)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    complaintId,
                    "Sent for Review",
                    newStatus,
                    adminId,
                    remarks.trim()
                ]
            );

            await connection.commit();

            return res.status(200).json({
                message: decision === "approve"
                    ? "Complaint approved and resolved successfully"
                    : "Complaint returned to staff for rework",
                complaintId: complaintId,
                previousStatus: "Sent for Review",
                status: newStatus,
                assignedTo: complaint.assigned_to
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            console.error("Admin Review Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// ==========================================
// STUDENT COMPLAINT ACTIONS
// ==========================================


app.patch(
    "/complaints/:id/reopen",
    authMiddleware,
    authorizeRole("student"),
    async (req, res) => {

        const complaintId = Number(req.params.id);
        const studentId = req.user.user_id;
        const { reason } = req.body;

        // 1. Validate complaint ID
        if (!Number.isInteger(complaintId) || complaintId <= 0) {
            return res.status(400).json({
                message: "Invalid complaint ID"
            });
        }

        // 2. Validate reopen reason
        const wordCount = typeof reason === "string"
            ? reason.trim().split(/\s+/).filter(Boolean).length
            : 0;

        if (wordCount < 5 || wordCount > 100) {
            return res.status(400).json({
                message: "Reopen reason must contain 5 to 100 words"
            });
        }

        let connection;

        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // 3. Lock complaint row
            const [complaints] = await connection.execute(
                `SELECT complaint_id, user_id, status
                 FROM complaints
                 WHERE complaint_id = ?
                 FOR UPDATE`,
                [complaintId]
            );

            if (complaints.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    message: "Complaint not found"
                });
            }

            const complaint = complaints[0];

            // 4. Verify original student
            if (complaint.user_id !== studentId) {
                await connection.rollback();
                return res.status(403).json({
                    message: "You can only reopen your own complaints"
                });
            }

            // 5. Only resolved complaints can be reopened
            if (complaint.status !== "Resolved") {
                await connection.rollback();
                return res.status(400).json({
                    message: "Only resolved complaints can be reopened"
                });
            }

            // 6. Update complaint status
            await connection.execute(
                `UPDATE complaints
                 SET status = 'Under Review'
                 WHERE complaint_id = ?`,
                [complaintId]
            );

            // 7. Insert history
            await connection.execute(
                `INSERT INTO complaint_history
                 (complaint_id, old_status, new_status, changed_by, remarks)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    complaintId,
                    "Resolved",
                    "Under Review",
                    studentId,
                    reason.trim()
                ]
            );

            await connection.commit();

            return res.status(200).json({
                message: "Complaint reopened successfully",
                complaintId: complaintId,
                previousStatus: "Resolved",
                status: "Under Review"
            });

        } catch (error) {

            if (connection) {
                await connection.rollback();
            }

            console.error("Reopen Complaint Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// ==========================================
// STAFF AVAILABILITY
// ==========================================

app.patch(
    "/staff/availability",
    authMiddleware,
    authorizeRole("staff"),
    async (req, res) => {

        const staffId = req.user.user_id;
        const { availability_status } = req.body;

        // 1. Validate availability status
        if (!["Available", "On Leave"].includes(availability_status)) {
            return res.status(400).json({
                message: "Availability must be Available or On Leave"
            });
        }

        try {
            // 2. Update staff availability
            const [result] = await db.execute(
                `UPDATE users
                 SET availability_status = ?
                 WHERE user_id = ? AND role = 'staff'`,
                [availability_status, staffId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Staff account not found"
                });
            }

            return res.status(200).json({
                message: "Availability updated successfully",
                staffId: staffId,
                availability_status: availability_status
            });

        } catch (error) {
            console.error("Staff Availability Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }
);


// ==========================================
// ADMIN DASHBOARD AND COMPLAINT HISTORY
// ==========================================

app.get(
    "/admin/dashboard",
    authMiddleware,
    authorizeRole("admin"),
    async (req, res) => {

        try {

            // 1. Complaint statistics
            const [complaintStats] = await db.execute(
                `SELECT
                    COUNT(*) AS total_complaints,

                    SUM(status = 'Submitted') AS submitted,
                    SUM(status = 'Under Review') AS under_review,
                    SUM(status = 'Assigned') AS assigned,
                    SUM(status = 'In Progress') AS in_progress,
                    SUM(status = 'Sent for Review') AS sent_for_review,
                    SUM(status = 'Resolved') AS resolved,
                    SUM(status = 'Rejected') AS rejected,
                    SUM(status = 'Withdrawn') AS withdrawn

                 FROM complaints`
            );

            // 2. Staff workload
            const [staffWorkload] = await db.execute(
                `SELECT
                    u.user_id,
                    u.user_name,
                    u.availability_status,

                    COUNT(
                        CASE
                            WHEN c.status IN (
                                'Assigned',
                                'In Progress',
                                'Sent for Review'
                            )
                            THEN c.complaint_id
                        END
                    ) AS active_complaints

                 FROM users u

                 LEFT JOIN complaints c
                    ON u.user_id = c.assigned_to

                 WHERE u.role = 'staff'

                 GROUP BY
                    u.user_id,
                    u.user_name,
                    u.availability_status

                 ORDER BY active_complaints DESC`
            );

            // 3. Send dashboard response
            return res.status(200).json({
                message: "Admin dashboard data fetched successfully",

                complaint_statistics: complaintStats[0],

                staff_workload: staffWorkload
            });

        } catch (error) {

            console.error("Admin Dashboard Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }
);


app.get(
    "/complaints/:id/history",
    authMiddleware,
    async (req, res) => {

        const complaintId = Number(req.params.id);
        const userId = req.user.user_id;
        const role = req.user.role;

        // 1. Validate complaint ID
        if (!Number.isInteger(complaintId) || complaintId <= 0) {
            return res.status(400).json({
                message: "Invalid complaint ID"
            });
        }

        try {

            // 2. Check complaint existence and access
            const [complaints] = await db.execute(
                `SELECT complaint_id, user_id, assigned_to
                 FROM complaints
                 WHERE complaint_id = ?`,
                [complaintId]
            );

            if (complaints.length === 0) {
                return res.status(404).json({
                    message: "Complaint not found"
                });
            }

            const complaint = complaints[0];

            // 3. Role-based access
            if (role === "student" && complaint.user_id !== userId) {
                return res.status(403).json({
                    message: "You cannot view this complaint history"
                });
            }

            if (role === "staff" && complaint.assigned_to !== userId) {
                return res.status(403).json({
                    message: "You cannot view this complaint history"
                });
            }

            if (!["student", "staff", "admin"].includes(role)) {
                return res.status(403).json({
                    message: "Access denied"
                });
            }

            // 4. Fetch complaint history
            const [history] = await db.execute(
                `SELECT
                    h.history_id,
                    h.complaint_id,
                    h.old_status,
                    h.new_status,
                    h.remarks,
                    h.changed_at,
                    u.user_id AS changed_by,
                    u.user_name AS changed_by_name,
                    u.role AS changed_by_role

                 FROM complaint_history h

                 JOIN users u
                    ON h.changed_by = u.user_id

                 WHERE h.complaint_id = ?

                 ORDER BY h.changed_at ASC, h.history_id ASC`,
                [complaintId]
            );

            return res.status(200).json({
                message: "Complaint history fetched successfully",
                complaintId: complaintId,
                total_events: history.length,
                history: history
            });

        } catch (error) {

            console.error("Complaint History Error:", error);

            return res.status(500).json({
                message: "Internal server error"
            });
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

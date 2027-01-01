// ==========================================
// LOGIN / SIGNUP FORM SWITCHING
// ==========================================

const switchBtns = document.querySelectorAll(".switch-btn");
const loginContent = document.getElementById("login-content");
const signupContent = document.getElementById("signup-content");
switchBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    switchBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    if (btn.dataset.tab === "login") {
      loginContent.style.display = "block";
      signupContent.style.display = "none";
    } else {
      loginContent.style.display = "none";
      signupContent.style.display = "block";
    }
  });
});

// ==========================================
// LOGIN VALIDATION AND API SUBMISSION
// ==========================================

async function validateLogin() {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const userEmailInput = document.getElementById("user_email_login");
  const userPassInput = document.getElementById("user_pass_login");
  const loginBtn = document.getElementById("submit-login-btn");

  const userEmail = userEmailInput.value.trim();
  const userPass = userPassInput.value;

  // Client-side validation
  if (!userEmail || !userPass) {
    throwMsg("Enter Required Fields", "login-throw-msg");
    return;
  }

  if (!emailPattern.test(userEmail)) {
    throwMsg("Enter a valid email", "login-throw-msg");
    return;
  }

  if (userPass.includes(" ")) {
    throwMsg("Password cannot contain spaces", "login-throw-msg");
    return;
  }

  if (userPass.length < 8) {
    throwMsg("Password must be at least 8 characters long", "login-throw-msg");
    return;
  }

  // Backend login API
  loginBtn.disabled = true;

  try {
    const response = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email: userEmail,
        password: userPass
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throwMsg(data.message || "Login failed", "login-throw-msg");
      return;
    }

    // Store authentication details
    localStorage.setItem("campusfix_token", data.token);
    localStorage.setItem("campusfix_user", JSON.stringify(data.user));

    alert("Login successful! Welcome " + data.user.user_name);

    // Temporary role-based redirect
    if (data.user.role === "admin") {
      window.location.href = "adminDashboard.html";
    } else if (data.user.role === "staff") {
      window.location.href = "staffDashboard.html";
    } else {
      window.location.href = "studentDashboard.html";
    }

  } catch (error) {
    console.error("Login Error:", error);
    throwMsg("Unable to connect to server. Please try again.", "login-throw-msg");
  } finally {
    loginBtn.disabled = false;
  }
}

// ==========================================
// SIGNUP VALIDATION AND API SUBMISSION
// ==========================================

async function validateSignUp() {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const mobilePattern = /^[6-9]\d{9}$/;

  const fullNameInput = document.getElementById("user_fullName_signup");
  const userEmailInput = document.getElementById("user_email_signup");
  const userMobileInput = document.getElementById("user_mobile_signup");
  const userPassInput = document.getElementById("user_pass_signup");
  const userPassInput_cnf = document.getElementById(
    "user_pass_signup_Confirmation"
  );

  const userName = fullNameInput.value.trim();
  const userEmail = userEmailInput.value.trim();
  const userMobile = userMobileInput.value.trim();
  const userPass = userPassInput.value;
  const userPass_cnf = userPassInput_cnf.value;

  // Client-side validation
  if (!userName || !userEmail || !userMobile || !userPass || !userPass_cnf) {
    throwMsg("Enter All the required fields", "signup-throw-msg");
    return;
  }

  if (!emailPattern.test(userEmail)) {
    throwMsg("Enter a valid email", "signup-throw-msg");
    return;
  }

  if (!mobilePattern.test(userMobile)) {
    throwMsg("Enter a valid 10-digit mobile number", "signup-throw-msg");
    return;
  }

  if (userPass.includes(" ")) {
    throwMsg("Password cannot contain spaces", "signup-throw-msg");
    return;
  }

  if (userPass.length < 8) {
    throwMsg("Password must be at least 8 characters long", "signup-throw-msg");
    return;
  }

  if (userPass !== userPass_cnf) {
    throwMsg("Password Mismatch", "signup-throw-msg");
    return;
  }

  // Backend API integration
  const signupBtn = document.getElementById("submit-signup-btn");
  signupBtn.disabled = true;

  try {
    const response = await fetch("http://localhost:3000/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        user_name: userName,
        email: userEmail,
        mobile: userMobile,
        password: userPass
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throwMsg(data.message || "Signup failed", "signup-throw-msg");
      return;
    }

    alert("Account created successfully! Please login.");

    // Switch to login and prefill email
    document.getElementById("user_email_login").value = userEmail;

    document.querySelector('[data-tab="login"]').click();

    fullNameInput.value = "";
    userEmailInput.value = "";
    userMobileInput.value = "";
    userPassInput.value = "";
    userPassInput_cnf.value = "";

  } catch (error) {
    console.error("Signup Error:", error);
    throwMsg("Unable to connect to server. Please try again.", "signup-throw-msg");
  } finally {
    signupBtn.disabled = false;
  }
}

// ==========================================
// FORM ERROR MESSAGES
// ==========================================

let msgTimer;
function throwMsg(msg, msgBox) {
  const loginMsgBox = document.getElementById("login-throw-msg");
  const signupMsgBox = document.getElementById("signup-throw-msg");
  if (msgBox == "login-throw-msg") {
    loginMsgBox.innerHTML = `<p>* ${msg}</p >`;
    loginMsgBox.classList.add("show");
  } else if (msgBox == "signup-throw-msg") {
    signupMsgBox.innerHTML = `<p>* ${msg}</p >`;
    signupMsgBox.classList.add("show");
  }
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => {
    loginMsgBox.classList.remove("show");
    loginMsgBox.innerHTML = "";
    signupMsgBox.classList.remove("show");
    signupMsgBox.innerHTML = "";
  }, 4000);
}

// Submit the currently visible form when Enter is pressed.
document.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    if (loginContent.style.display !== "none") {
      validateLogin();
    } else if (signupContent.style.display !== "none") {
      validateSignUp();
    }
  }
});
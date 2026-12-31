// Form Switching from login -><- signup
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
//==========================================================
// Client Side Validation for login and signup forms
function validateLogin() {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let userEmailInput = document.getElementById("user_email_login");
  let userPassInput = document.getElementById("user_pass_login");
  let userEmail = userEmailInput.value;
  let userPass = userPassInput.value;
  if (!userEmail || !userPass) {
    throwMsg("Enter Required Fields", "login-throw-msg");
    return;
  }
  if (!emailPattern.test(userEmail.trim())) {
    throwMsg("Enter a valid email", "login-throw-msg");
    userEmailInput.value = "";
    return;
  }
  if (userPass.trim().includes(" ")) {
    throwMsg("Password cannot contain spaces", "login-throw-msg");
    userPassInput.value = "";
    return;
  }
  if (userPass.trim().length < 8) {
    throwMsg("Password must be 8 digits longer", "login-throw-msg");
    userPassInput.value = "";
    return;
  }

  console.log(userEmail, userPass);
}
// validateSignUp function
function validateSignUp() {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const mobilePattern = /^[6-9]\d{9}$/;
  const fullNameInput = document.getElementById("user_fullName_signup");
  const userEmailInput = document.getElementById("user_email_signup");
  const userMobileInput = document.getElementById("user_mobile_signup");
  const userPassInput = document.getElementById("user_pass_signup");
  const userPassInput_cnf = document.getElementById(
    "user_pass_signup_Confirmation",
  );

  let userName = fullNameInput.value;
  let userEmail = userEmailInput.value;
  let userMobile = userMobileInput.value;
  let userPass = userPassInput.value;
  let userPass_cnf = userPassInput_cnf.value;
  if (!userName || !userEmail || !userMobile || !userPass || !userPass_cnf) {
    throwMsg("Enter All the required fields", "signup-throw-msg");
    return;
  }
  if (!emailPattern.test(userEmail.trim())) {
    throwMsg("Enter a valid email", "signup-throw-msg");
    userEmailInput.value = "";
    return;
  }
  if (!mobilePattern.test(userMobile)) {
    throwMsg("Enter a valid 10-digit mobile number", "signup-throw-msg");
    userMobileInput.value = "";
    return;
  }
  if (userPass.trim().includes(" ")) {
    throwMsg("Password cannot contain spaces", "signup-throw-msg");
    userPassInput.value = "";
    return;
  }
  if (userPass.trim().length < 8) {
    throwMsg("Password must be 8 digits longer", "signup-throw-msg");
    userPassInput.value = "";
    return;
  }
  if (userPass !== userPass_cnf) {
    throwMsg("Password Mismatch", "signup-throw-msg");
    userPassInput_cnf.value = "";
    return;
  }
  console.log(userName, userEmail, userMobile, userPass, userPass_cnf);
}
// Showing error messages for userEnd validation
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

document.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {

        if (loginContent.style.display !== "none") {
            validateLogin();
        } 
        else if (signupContent.style.display !== "none") {
            validateSignUp();
        }

    }
});
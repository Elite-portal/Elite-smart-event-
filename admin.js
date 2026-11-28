const addBtn = document.getElementById("addBtn");
const newName = document.getElementById("newName");
const newPhone = document.getElementById("newPhone");
const newSeat = document.getElementById("newSeat");
const newTable = document.getElementById("newTable");
const adminResult = document.getElementById("adminResult");

addBtn.addEventListener("click", async function () {
  const name = newName.value.trim();
  const phone = newPhone.value.trim();
  const seat = newSeat.value.trim();
  const table = newTable.value.trim();
    loadGuests();
  if (name === "" || phone === "" || seat === "" || table === "") {
    adminResult.textContent = "Please fill in all four boxes.";
    return;
  }

  adminResult.textContent = "Saving...";

  try {
        const ref = db.collection("guests").doc(phone);
    const existing = await ref.get();

    if (existing.exists) {
      adminResult.textContent = "A guest with this phone number already exists.";
      return;
    }

    await ref.set({
      name: name,
      phone: phone,
      seat: Number(seat),
      table: table
    });

    adminResult.textContent = name + " added: seat " + seat + " at " + table + ".";
    newName.value = "";
    newPhone.value = "";
    newSeat.value = "";
    newTable.value = "";
  } catch (error) {
    adminResult.textContent = "Error: " + error.message;
  }
});
async function loadGuests() {
  const guestList = document.getElementById("guestList");
  const guestCount = document.getElementById("guestCount");

  try {
    const snapshot = await db.collection("guests").get();
    guestCount.textContent = "Total guests: " + snapshot.size;
    guestList.innerHTML = "";

    snapshot.forEach(function (doc) {
      const g = doc.data();
      const row = document.createElement("p");
      row.textContent = g.name + " | " + g.phone + " | Seat " + g.seat + " | " + g.table;
      guestList.appendChild(row);
    });
  } catch (error) {
    guestCount.textContent = "Error: " + error.message;
  }
}

const auth = firebase.auth();
const loginArea = document.getElementById("loginArea");
const adminArea = document.getElementById("adminArea");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const loginResult = document.getElementById("loginResult");

loginBtn.addEventListener("click", async function () {
  const email = loginEmail.value.trim();
  const password = loginPassword.value;

  if (email === "" || password === "") {
    loginResult.textContent = "Please enter your email and password.";
    return;
  }

  loginResult.textContent = "Signing in...";

  try {
    await auth.signInWithEmailAndPassword(email, password);
    loginPassword.value = "";
    loginResult.textContent = "";
  } catch (error) {
    loginResult.textContent = "Login failed. Check your email and password.";
  }
});

logoutBtn.addEventListener("click", function () {
  auth.signOut();
});

auth.onAuthStateChanged(function (user) {
  if (user) {
    loginArea.style.display = "none";
    adminArea.style.display = "block";
    loadGuests();
  } else {
    loginArea.style.display = "block";
    adminArea.style.display = "none";
  }
});
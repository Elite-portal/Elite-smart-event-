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
    loadGuests();
  } catch (error) {
    adminResult.textContent = "Error: " + error.message;
  }
});

async function loadGuests() {
  const guestList = document.getElementById("guestList");
  const guestCount = document.getElementById("guestCount");

  try {
    const snapshot = await db.collection("guests").get();
    let arrivedCount = 0;
    guestList.innerHTML = "";

    snapshot.forEach(function (doc) {
      const g = doc.data();
      if (g.arrived) {
        arrivedCount++;
      }
      const row = document.createElement("p");
      const status = g.arrived ? "Arrived" : "Not yet";
      row.textContent = g.name + " | " + g.phone + " | Seat " + g.seat + " | " + g.table + " | " + status;
      guestList.appendChild(row);
    });

    guestCount.textContent = "Arrived: " + arrivedCount + " of " + snapshot.size;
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

document.getElementById("refreshBtn").addEventListener("click", loadGuests);
const eventFields = ["eventName", "date", "venue", "mapLink", "parking", "dressCode", "wifi", "announcement", "timetable"];
const saveEventBtn = document.getElementById("saveEventBtn");
const eventResult = document.getElementById("eventResult");

async function loadEventForm() {
  try {
    const doc = await db.collection("event").doc("details").get();
    if (doc.exists) {
      const e = doc.data();
      eventFields.forEach(function (f) {
        document.getElementById("ev_" + f).value = e[f] || "";
      });
    }
  } catch (error) {
    eventResult.textContent = "Error: " + error.message;
  }
}

saveEventBtn.addEventListener("click", async function () {
  const data = {};
  eventFields.forEach(function (f) {
    data[f] = document.getElementById("ev_" + f).value.trim();
  });

  eventResult.textContent = "Saving...";

  try {
    await db.collection("event").doc("details").set(data);
    eventResult.textContent = "Event details saved.";
  } catch (error) {
    eventResult.textContent = "Error: " + error.message;
  }
});

auth.onAuthStateChanged(function (user) {
  if (user) {
    loadEventForm();
  }
});
function tableId(t) {
  return t.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

async function rebuildTables() {
  const rebuildResult = document.getElementById("rebuildResult");
  rebuildResult.textContent = "Updating...";

  try {
    const snapshot = await db.collection("guests").get();
    const groups = {};

    snapshot.forEach(function (doc) {
      const g = doc.data();
      const id = tableId(String(g.table || ""));
      if (id === "") {
        return;
      }
      if (!groups[id]) {
        groups[id] = { table: g.table, names: [] };
      }
      groups[id].names.push(g.name);
    });

    const batch = db.batch();
    Object.keys(groups).forEach(function (id) {
      batch.set(db.collection("tables").doc(id), groups[id]);
    });
    await batch.commit();

    rebuildResult.textContent = "Tablemate lists updated for " + Object.keys(groups).length + " table(s).";
  } catch (error) {
    rebuildResult.textContent = "Error: " + error.message;
  }
}

document.getElementById("rebuildBtn").addEventListener("click", rebuildTables);
function resizeImage(file, maxSize) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onerror = function () {
      reject(new Error("Could not read the photo."));
    };
    reader.onload = function () {
      const img = new Image();
      img.onerror = function () {
        reject(new Error("This file is not a valid image."));
      };
      img.onload = function () {
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSize) {
          h = Math.round(h * maxSize / w);
          w = maxSize;
        } else if (h >= w && h > maxSize) {
          w = Math.round(w * maxSize / h);
          h = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function loadAdminPhotos() {
  const box = document.getElementById("photoPreview");
  try {
    const snapshot = await db.collection("gallery").orderBy("createdAt", "desc").limit(12).get();
    box.innerHTML = "";
    snapshot.forEach(function (doc) {
      const img = document.createElement("img");
      img.src = doc.data().image;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      img.style.marginTop = "10px";
      box.appendChild(img);
    });
  } catch (error) {
    box.textContent = "Error: " + error.message;
  }
}

document.getElementById("uploadPhotoBtn").addEventListener("click", async function () {
  const photoInput = document.getElementById("photoInput");
  const photoResult = document.getElementById("photoResult");
  const file = photoInput.files[0];

  if (!file) {
    photoResult.textContent = "Please choose a photo first.";
    return;
  }

  photoResult.textContent = "Uploading...";

  try {
    const dataUrl = await resizeImage(file, 900);
    if (dataUrl.length > 900000) {
      photoResult.textContent = "This photo is too large. Try another one.";
      return;
    }
    await db.collection("gallery").add({
      image: dataUrl,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    photoResult.textContent = "Photo uploaded.";
    photoInput.value = "";
    loadAdminPhotos();
  } catch (error) {
    photoResult.textContent = "Error: " + error.message;
  }
});

auth.onAuthStateChanged(function (user) {
  if (user) {
    loadAdminPhotos();
  }
});
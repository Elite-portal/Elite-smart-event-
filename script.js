const findBtn = document.getElementById("findBtn");
const guestName = document.getElementById("guestName");
const guestPhone = document.getElementById("guestPhone");
const result = document.getElementById("result");
const arriveBtn = document.getElementById("arriveBtn");
const arriveResult = document.getElementById("arriveResult");

let currentPhone = "";

function showArrival(g) {
  if (g.arrived) {
    arriveBtn.style.display = "none";
    arriveResult.textContent = "You have already checked in.";
  } else {
    arriveBtn.style.display = "block";
    arriveResult.textContent = "";
  }
}

findBtn.addEventListener("click", async function () {
  const name = guestName.value.trim();
  const phone = guestPhone.value.trim();

  arriveBtn.style.display = "none";
  arriveResult.textContent = "";

  if (name === "" || phone === "") {
    result.textContent = "Please enter your name and phone number.";
    return;
  }

  result.textContent = "Searching...";

  try {
    const doc = await db.collection("guests").doc(phone).get();

    let found = null;
    if (doc.exists) {
      const g = doc.data();
      if (g.name.toLowerCase() === name.toLowerCase()) {
        found = g;
      }
    }

    if (found) {
      currentPhone = phone;
      result.textContent = "Welcome, " + found.name + "! Your seat is " + found.seat + " at " + found.table + ".";
      showArrival(found);
    } else {
      result.textContent = "Sorry, we could not find you. Please check your name and phone number.";
    }
  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
});

arriveBtn.addEventListener("click", async function () {
  arriveResult.textContent = "Checking you in...";

  try {
    await db.collection("guests").doc(currentPhone).update({
      arrived: true,
      arrivedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    arriveBtn.style.display = "none";
    arriveResult.textContent = "Thank you! You are checked in.";
  } catch (error) {
    arriveResult.textContent = "Could not check in. You may already be checked in.";
  }
});
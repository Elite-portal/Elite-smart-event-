const findBtn = document.getElementById("findBtn");
const guestName = document.getElementById("guestName");
const guestPhone = document.getElementById("guestPhone");
const result = document.getElementById("result");

findBtn.addEventListener("click", async function () {
  const name = guestName.value.trim();
  const phone = guestPhone.value.trim();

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
      result.textContent = "Welcome, " + found.name + "! Your seat is " + found.seat + " at " + found.table + ".";
    } else {
      result.textContent = "Sorry, we could not find you. Please check your name and phone number.";
    }
  } catch (error) {
    result.textContent = "Error: " + error.message;
  }
});
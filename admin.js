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
    const existing = await db.collection("guests").where("phone", "==", phone).get();

    if (!existing.empty) {
      adminResult.textContent = "A guest with this phone number already exists.";
      return;
    }

    await db.collection("guests").add({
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

loadGuests();
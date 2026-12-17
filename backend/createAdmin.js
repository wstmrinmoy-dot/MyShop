const readline = require("readline");
const bcrypt = require("bcryptjs");
const db = require("./database");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function createAdmin() {
  try {
    const existingAdmin = db
      .prepare("SELECT id FROM users WHERE role = 'admin'")
      .get();

    if (existingAdmin) {
      console.log("An admin account already exists.");
      return;
    }

    const name = await ask("Admin Name: ");
    const email = await ask("Admin Email: ");
    const password = await ask("Admin Password: ");

    if (!name.trim() || !email.trim() || password.length < 8) {
      console.log("Invalid details. Password must be at least 8 characters.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    db.prepare(
      `
            INSERT INTO users (name, email, password, role)
            VALUES (?, ?, ?, 'admin')
        `,
    ).run(name.trim(), email.trim().toLowerCase(), hashedPassword);

    console.log("Admin account created successfully!");
  } catch (error) {
    console.log("Error:", error.message);
  } finally {
    rl.close();
  }
}

createAdmin();

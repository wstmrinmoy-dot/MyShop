const readline = require("readline");
const bcrypt = require("bcryptjs");
const db = require("./database");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function changeAdmin() {
  try {
    const admin = db.prepare("SELECT id FROM users WHERE role = 'admin'").get();

    if (!admin) {
      console.log("Admin account not found!");
      return;
    }

    rl.question("New Admin Email: ", async (email) => {
      rl.question("New Admin Password: ", async (password) => {
        try {
          email = email.trim().toLowerCase();

          if (!email || password.length < 8) {
            console.log(
              "Invalid details! Password must be at least 8 characters.",
            );
            return;
          }

          const existing = db
            .prepare("SELECT id FROM users WHERE email = ? AND id != ?")
            .get(email, admin.id);

          if (existing) {
            console.log("This email is already used!");
            return;
          }

          const hashedPassword = await bcrypt.hash(password, 12);

          db.prepare(
            `
                        UPDATE users
                        SET email = ?, password = ?
                        WHERE id = ?
                    `,
          ).run(email, hashedPassword, admin.id);

          console.log("Admin ID and Password changed successfully!");
        } catch (error) {
          console.log("Error:", error.message);
        } finally {
          rl.close();
        }
      });
    });
  } catch (error) {
    console.log("Error:", error.message);
    rl.close();
  }
}

changeAdmin();

// Initial Admin Account Setup
async function startServer() {
  try {
    const name = process.env.ADMIN_NAME?.trim();
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (name && email && password) {
      const existingAdmin = db
        .prepare("SELECT id FROM users WHERE role = 'admin'")
        .get();

      if (existingAdmin) {
        console.log("Admin account already exists.");
      } else if (password.length < 8) {
        console.log("Admin password must be at least 8 characters.");
      } else {
        const existingUser = db
          .prepare("SELECT id FROM users WHERE email = ?")
          .get(email);

        if (existingUser) {
          db.prepare(
            `
            UPDATE users
            SET role = 'admin'
            WHERE id = ?
          `,
          ).run(existingUser.id);

          console.log(
            "Existing customer account promoted to Admin successfully.",
          );
        } else {
          const hashedPassword = await bcrypt.hash(password, 12);

          db.prepare(
            `
            INSERT INTO users (name, email, password, role)
            VALUES (?, ?, ?, 'admin')
          `,
          ).run(name, email, hashedPassword);

          console.log("Initial Admin created successfully.");
        }
      }
    } else {
      console.log("Admin creation variables are not configured.");
    }
  } catch (error) {
    console.error("Admin setup error:", error.message);
  }

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`MyShop Server running at http://localhost:${PORT}`);
  });
}

startServer();

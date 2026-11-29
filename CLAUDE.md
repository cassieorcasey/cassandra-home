# CLAUDE.md

## Git: commit & push

- Sebelum commit & push ke repo GitHub ini, **selalu tanya dulu** ke pengguna: mau commit & push sendiri, atau Claude yang melakukannya.
- Bila Claude yang melakukannya, **tanya lagi isi pesan commit-nya** sebelum menjalankan `git commit`.
- Jangan commit atau push tanpa kedua konfirmasi di atas.
- Bila Claude yang commit & push, commit harus tercatat atas `cassieorcasey <sheishirorakki@gmail.com>` (author dan committer). Atur dulu `git config user.name "cassieorcasey"` dan `git config user.email "sheishirorakki@gmail.com"` sebelum commit, lalu periksa dengan `git log -1 --format='%an <%ae> | %cn <%ce>'`.
- Identitas ini sudah diverifikasi lewat API GitHub terkait ke akun `cassieorcasey` (id 217584528), contohnya commit logo `d2e5a5f` "Add Rail monogram favicon". Setelah push, periksa lewat API GitHub (`get_commit`) bahwa `author.login` = `cassieorcasey`.

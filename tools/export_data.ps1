# Exports player data for balancing into the "export" folder. Run it from anywhere:
#   powershell -ExecutionPolicy Bypass -File C:\Users\jason\Downloads\bac-game\tools\export_data.ps1
# It only reads (SELECT). No emails, passwords, tokens or Discord ids are included.
$server = Join-Path $PSScriptRoot "..\server"
$out = Join-Path $PSScriptRoot "..\export"
New-Item -ItemType Directory -Force -Path $out | Out-Null
Set-Location $server

$queries = [ordered]@{
  "players" = "SELECT u.name, u.created AS joined, u.banned, s.updated AS last_sync, s.play, s.all_tot, s.best, s.leg, s.ach, s.boss_w, s.ev_w, s.resets, s.ends, s.winters, (SELECT COUNT(*) FROM friendships f WHERE (f.a = u.id OR f.b = u.id) AND f.status = 'accepted') AS friends, s.data FROM users u LEFT JOIN saves s ON s.user_id = u.id";
  "progress" = "SELECT u.name, p.t, p.play, p.all_tot, p.leg, p.ach, p.resets, p.st, p.clicks, p.nodes, p.games, p.medals FROM progress_log p JOIN users u ON u.id = p.user_id ORDER BY p.user_id, p.t";
  "arcade" = "SELECT a.game, u.name, a.score, a.updated FROM arcade a JOIN users u ON u.id = a.user_id";
  "friend_games" = "SELECT game, status, COUNT(*) AS n FROM fgames GROUP BY game, status";
  "daily" = "SELECT u.name, d.day, d.total FROM daily d JOIN users u ON u.id = d.user_id";
  "gifts" = "SELECT day, COUNT(*) AS sent, SUM(cday IS NOT NULL) AS opened FROM gifts GROUP BY day ORDER BY day";
  "challenges" = "SELECT a.name AS challenger, b.name AS friend, c.stat, c.status, c.winner, c.created, c.start, c.endt, c.a0, c.ac, c.b0, c.bc FROM challenges c JOIN users a ON a.id = c.a JOIN users b ON b.id = c.b ORDER BY c.id";
  "suggestions" = "SELECT id, created, name, kind, text FROM suggestions ORDER BY id";
}
foreach ($k in $queries.Keys) {
  Write-Host "Exporting $k ..."
  $json = npx wrangler d1 execute bac-db --remote --json --command $queries[$k]
  $json | Out-File -Encoding utf8 (Join-Path $out "$k.json")
}
Write-Host ""
Write-Host "Done. Zip or attach the files in: $out"

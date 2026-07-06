Set-Location -LiteralPath $PSScriptRoot
& "D:\Node\node.exe" "node_modules\next\dist\bin\next" dev -H 127.0.0.1 -p 3000 *>&1 | Tee-Object -FilePath "dev-server.log"

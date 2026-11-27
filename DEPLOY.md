# Sabit event deployment

Run these steps from PowerShell during the event. Keep wallet keys and the Gemini key in `C:\sabit-secrets\` until needed. Use Node.js 22.13 or newer in the 22.x release line.

1. **Fund the deployer and AI wallets.** Get Fuji test AVAX from the [Avalanche Builder Hub faucet](https://build.avax.network/console/primary-network/faucet) and send it to both public wallet addresses on Fuji. Fund the Core wallet you will use for the human demo as well. Check the AVAX balance on both address pages before continuing.

   ```powershell
   $repo = 'D:\Hackathons and stuff\5. GDGoC blockchain\sabit'
   Set-Location -LiteralPath $repo
   $deployerAddress = Read-Host 'Deployer public wallet address'
   $aiAddress = Read-Host 'AI public wallet address'
   Start-Process "https://testnet.snowtrace.io/address/$deployerAddress"
   Start-Process "https://testnet.snowtrace.io/address/$aiAddress"
   ```

2. **Deploy Sabit with a one-hour reveal window.** The command prints the contract address, deploy block, explorer link, and four lines for the frontend. The temporary deployment file is moved back to `C:\sabit-secrets\` when the command finishes.

   ```powershell
   Set-Location -LiteralPath $repo
   npm ci --prefix contracts
   if ($LASTEXITCODE -ne 0) { throw 'Contract dependency install failed.' }
   if (Test-Path -LiteralPath 'contracts\.env') { throw 'Move the existing contracts\.env to C:\sabit-secrets\ first.' }
   Copy-Item -LiteralPath 'C:\sabit-secrets\.env' -Destination 'contracts\.env' -ErrorAction Stop
   try {
     Add-Content -LiteralPath 'contracts\.env' -Value "`nREVEAL_WINDOW=3600" -ErrorAction Stop
     git check-ignore contracts/.env
     if ($LASTEXITCODE -ne 0) { throw 'contracts/.env must be gitignored.' }
     npm --prefix contracts run deploy:fuji
     if ($LASTEXITCODE -ne 0) { throw 'Fuji deployment failed.' }
   } finally {
     $usedConfig = Join-Path 'C:\sabit-secrets' ('fuji-deploy-' + [guid]::NewGuid() + '.env')
     Move-Item -LiteralPath 'contracts\.env' -Destination $usedConfig -ErrorAction Stop
   }
   $sabitAddress = Read-Host 'Contract address from deploy output'
   $deployBlock = Read-Host 'Block number from deploy output'
   ```

3. **Verify the contract on Fuji.** Pass the same constructor value used at deploy. Open the **Contract** tab on the explorer to check the published source once the command finishes.

   ```powershell
   npm --prefix contracts run verify:fuji -- $sabitAddress 3600
   Start-Process "https://testnet.snowtrace.io/address/$sabitAddress#code"
   ```

4. **Connect the frontend to Fuji and test a call.** Save the public deployment settings in `frontend\.env.local`. Stop any running Vite server and start it again. Open the URL it prints, connect Core on Fuji, and register a tipster name in **New Call**. Select **Demo: +2 min**, review and seal, and save the backup. Open **My Calls** after the countdown and reveal. Open the call proof and select **Verify it yourself**.

   ```powershell
   @"
   VITE_CHAIN=fuji
   VITE_DATA_MODE=chain
   VITE_SABIT_ADDRESS=$sabitAddress
   VITE_DEPLOY_BLOCK=$deployBlock
   VITE_OFFICIAL_AI_ADDRESSES=$aiAddress
   "@ | Set-Content -LiteralPath 'frontend\.env.local' -Encoding ascii
   npm ci --prefix frontend
   npm --prefix frontend run dev
   ```

5. **Seal the live AI calls with the funded AI wallet.** Use a separate PowerShell window. Load the key from `C:\sabit-secrets\` using the masked prompt. Review `ai:plan` for the Monday 15:30 PKT cutoff before running `ai:seal`. Check the public signer address against the AI badge setting from step 4. Keep the gitignored `ai/secrets/` call backups on this machine for Monday's reveal.

   ```powershell
   Set-Location -LiteralPath 'D:\Hackathons and stuff\5. GDGoC blockchain\sabit'
   npm ci --prefix ai
   npm --prefix ai run ai:plan
   $env:SABIT_RPC_URL = 'https://api.avax-test.network/ext/bc/C/rpc'
   $env:SABIT_CHAIN_ID = '43113'
   $env:SABIT_ADDRESS = Read-Host 'Fuji contract address'
   $env:AI_PRIVATE_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'AI wallet key' -AsSecureString)).Password
   try {
     npm --prefix ai run ai:seal
   } finally {
     Remove-Item Env:AI_PRIVATE_KEY
   }
   ```

6. **Plant two human demo calls.** Use a different ticker for each call. Give the first a short cutoff and leave it unrevealed. It counts as a loss one hour after that cutoff, so seal it far enough ahead to show expiry at the demo. Give the second a cutoff during the demo using the PKT picker. Save its backup and open **My Calls** while it is still sealed.

7. **Host the app on Vercel.** Import the GitHub repository, select the ref containing this setup, and leave the Root Directory at the repository root. Add these variables to the deployment environment in the Vercel project settings.

   ```text
   VITE_CHAIN
   VITE_DATA_MODE
   VITE_SABIT_ADDRESS
   VITE_DEPLOY_BLOCK
   VITE_OFFICIAL_AI_ADDRESSES
   VITE_PARSER_URL
   GEMINI_API_KEY
   GEMINI_MODEL
   FRONTEND_ORIGIN
   ```

   Copy the public Fuji settings from step 4. Leave the parser URL blank or unset for the built-in same-origin function. Enter the Gemini settings server-side and set the frontend origin if using a custom domain. Deploy, then open `/call/<id>` directly with a real Fuji call ID such as `/call/0`. Paste a tip on **New Call** to check `/api/parse`.

8. **Reveal the Monday calls.** Between 15:30 and 16:30 PKT on Monday, 30 November, connect each human tipster wallet and use **Reveal all** in **My Calls**. Import the saved backup first if the browser lacks a secret. In the AI PowerShell window from step 5, load the AI key again and reveal with the same wallet, contract, and `ai/secrets/` backups.

   ```powershell
   $env:AI_PRIVATE_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'AI wallet key' -AsSecureString)).Password
   try {
     npm --prefix ai run ai:reveal
   } finally {
     Remove-Item Env:AI_PRIVATE_KEY
   }
   ```

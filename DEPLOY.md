# Deploying Girona 2027 Planner to cPanel

## 1. Create a Subdomain in cPanel
1. Open **Domains** (or **Subdomains**) in cPanel.
2. Create a subdomain such as `girona.yourdomain.com` (note its Document Root folder, e.g. `/home/youruser/girona.yourdomain.com`).
3. Ensure **Force HTTPS Redirect** is enabled for the subdomain in cPanel -> Domains so session cookies and Google Sign-In work securely.

## 2. Create the MySQL Database
1. Open **MySQL Databases** in cPanel.
2. Create a new database and a new database user, and assign **ALL PRIVILEGES** to the user on that database.
3. Open **phpMyAdmin**, select the new database, click **Import**, and upload `api/schema.sql`.

## 3. Add GitHub Actions Secrets
In your GitHub repository, go to **Settings -> Secrets and variables -> Actions** and add the following secrets (used by `.github/workflows/deploy.yml` to generate `api/config.php` and FTP the build):

### FTP Secrets
| Secret | Example / Notes |
|---|---|
| `FTP_SERVER` | `ftp.yourdomain.com` |
| `FTP_USERNAME` | Your cPanel/FTP username |
| `FTP_PASSWORD` | Your cPanel/FTP password |
| `FTP_SERVER_DIR` | Target path ending in `/` (e.g. `/girona.yourdomain.com/` or `/` if the FTP account is scoped to the subdomain folder) |

### App & Backend Secrets (`api/config.php`)
| Secret | Required? | Notes |
|---|---|---|
| `DB_HOST` | Optional | Defaults to `localhost` |
| `DB_NAME` | Yes | MySQL database name from Step 2 |
| `DB_USER` | Yes | MySQL username from Step 2 |
| `DB_PASS` | Yes | MySQL password from Step 2 |
| `ADMIN_EMAIL` | Yes | Your email address (automatically granted admin access on sign-in) |
| `INVITE_CODE` | Optional | Shared code for first-time sign-ups (leave unset/empty to disable) |
| `GOOGLE_CLIENT_ID` | Optional | From Google Cloud Console -> Credentials -> OAuth 2.0 Client ID (add `https://girona.yourdomain.com` to **Authorized JavaScript origins**) |
| `SMTP_HOST` | Yes (for email OTP) | e.g. `mail.yourdomain.com` |
| `SMTP_PORT` | Optional | Defaults to `465` (`465` for SSL, `587` for STARTTLS) |
| `SMTP_SECURE` | Optional | Defaults to `ssl` (`ssl`, `tls`, or empty to use PHP `mail()`) |
| `SMTP_USER` | Yes (for email OTP) | cPanel email account, e.g. `girona@yourdomain.com` |
| `SMTP_PASS` | Yes (for email OTP) | Email account password |
| `SMTP_FROM` | Yes (for email OTP) | Sender email address |
| `SMTP_FROM_NAME` | Optional | Defaults to `Girona 2027` |
| `FLIGHT_PROVIDER` | Optional | Defaults to `aerodatabox` (`aerodatabox`, `flightaware`, or empty) |
| `FLIGHT_API_KEY` | Optional | API key for flight lookup (manual flight entry always works without one) |

## 4. Deploy via GitHub Actions
1. Push your code to the `main` branch (or trigger **Build and Deploy to cPanel** manually from the **Actions** tab in GitHub).
2. GitHub Actions will:
   - Build `frontend/` (`npm ci && npm run build`)
   - Copy `frontend/dist/*` and `api/*` into `_deploy/`
   - Generate `_deploy/api/config.php` from your GitHub Secrets
   - Upload `_deploy/` to your cPanel Document Root via FTP
3. Visit `https://girona.yourdomain.com` and sign in with your `ADMIN_EMAIL` to verify.

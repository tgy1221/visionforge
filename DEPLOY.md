# Deploying Vision Forge to GitHub Pages

## Prerequisites
- GitHub account: tgy1221
- GitHub CLI installed (already installed — just needs login)

## Step 1: Authenticate GitHub CLI
```bash
gh auth login
```
Follow the prompts. Choose GitHub.com → HTTPS → Login with browser.

## Step 2: Create the GitHub repository
```bash
cd ~/visionforge
gh repo create visionforge --public --source=. --remote=origin --push
```
This creates `https://github.com/tgy1221/visionforge` and pushes all commits.

## Step 3: Enable GitHub Pages
```bash
gh api repos/tgy1221/visionforge/pages \
  --method POST \
  --field build_type=legacy \
  --field source='{"branch":"main","path":"/"}'
```

## Step 4: Verify live URL
Wait 60–90 seconds, then open:
```
https://tgy1221.github.io/visionforge
```

## Step 5: Test the booking flow
1. Open the live URL
2. Click "Book a Discovery Call"
3. Pick a date/time in the Cal.com embed
4. Confirm you receive the email from Cal.com

## Step 6: Update your LinkedIn outreach template
Replace the placeholder URL in `outreach/penang-semiconductor-template.md` with:
```
https://tgy1221.github.io/visionforge
```

## Custom Domain (Later)
Once you register `visionforge.my`:
```bash
echo "visionforge.my" > CNAME
git add CNAME && git commit -m "chore: add custom domain CNAME"
git push origin main
```
Then in your DNS registrar, add a CNAME record: `www` → `tgy1221.github.io`

## Notes
- The Cal.com embed uses calLink `tgy1221/discovery` — make sure this event exists in your Cal.com account before sending outreach links
- If the Cal.com embed shows blank, log in to cal.com and verify the event type name is exactly `discovery`
- Add your photo: copy your photo to `assets/photo.jpg` and commit + push

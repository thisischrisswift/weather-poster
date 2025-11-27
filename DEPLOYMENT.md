# 🚀 Deployment Guide - GitHub Pages

This guide will help you deploy your Weather Poster to GitHub Pages.

## Prerequisites
- GitHub account
- Git installed locally (✅ already done!)

## Step 1: Create GitHub Repository

1. Go to [GitHub](https://github.com) and sign in
2. Click the **"+"** icon in the top right corner
3. Select **"New repository"**
4. Configure your repository:
   - **Repository name**: `weather-poster` (or any name you prefer)
   - **Visibility**: Public (required for free GitHub Pages)
   - **DO NOT** initialize with README, .gitignore, or license (we already have these)
5. Click **"Create repository"**

## Step 2: Connect Local Repository to GitHub

After creating the repository, GitHub will show you commands. Use these:

```bash
cd /Users/cswift/.gemini/antigravity/scratch/weather-poster
git remote add origin https://github.com/YOUR_USERNAME/weather-poster.git
git branch -M main
git push -u origin main
```

**Replace `YOUR_USERNAME` with your actual GitHub username!**

## Step 3: Enable GitHub Pages

1. Go to your repository on GitHub
2. Click **"Settings"** tab
3. Click **"Pages"** in the left sidebar
4. Under **"Source"**, select:
   - Branch: `main`
   - Folder: `/ (root)`
5. Click **"Save"**

## Step 4: Access Your Live Site

After 1-2 minutes, your site will be live at:
```
https://YOUR_USERNAME.github.io/weather-poster/
```

GitHub will show you the exact URL in the Pages settings.

## Making Updates

Whenever you make changes to your project:

```bash
git add .
git commit -m "Description of your changes"
git push
```

GitHub Pages will automatically rebuild and deploy your site within a few minutes!

## Troubleshooting

### Site not loading?
- Wait 2-3 minutes for initial deployment
- Check that GitHub Pages is enabled in Settings → Pages
- Verify your repository is public

### Weather API not working?
- Make sure your API keys are valid
- Check browser console for errors (F12)

### Need to update the site?
- Make your changes locally
- Commit and push using the commands above
- Wait 1-2 minutes for GitHub to rebuild

---

**🎉 That's it! Your Weather Poster will be live for the world to see!**

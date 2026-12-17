# Financial Wellness & Fee Calculator — User Guide

Welcome! This dashboard brings together your **Personal Budget**, **Business Budget**, and **Fee Calculator** into one private, automatically updating web app.

---

## 1. Opening the App & Quick Setup (Mac & Windows)

Works seamlessly on **Windows and Mac** in **Chrome, Edge, Brave, Arc, Safari, and Firefox**:

1. Open **`https://drsmith42.github.io/practice-fee-planner/`** in your browser — or double-click **`Open Financial Wellness Dashboard.html`** (works on Windows & Mac) or **`Open Financial Wellness Dashboard.webloc`** (Mac shortcut).
   - *Optional:* Bookmark the link, or in **Chrome / Edge / Brave / Arc**, use **Install App** (the install icon in the address bar) to pin it as a standalone desktop window!
2. **Choose how to start (first visit only):**
   - **If you have a starter or backup `.json` file:** Click **`Load Data File (.json)`** (or drag and drop your `.json` file directly onto the green banner or Welcome box) and select your file. All of your budgets, profiles, and client roster load immediately and save automatically inside your browser.
   - **If you are trying it out fresh:** Just click **`Start with Template`** (or edit any sample row) — no `.json` file is needed! Your browser automatically saves everything you type locally on your computer.
3. **Zero financial data is ever sent to any server** — everything stays strictly in your browser on your computer.

> **Tip:** To re-open the interactive 5-step tour inside the app anytime, click **`? Guide`** in the top-right corner.

---

## 2. Automatic Updates on Startup

Whenever a new version or improvement is released:
- **Opening your bookmark** automatically loads the latest published version of the dashboard.
- **If a tab is already open:** The app checks for updates on startup and whenever you return to the tab. If a newer version is ready, a blue banner appears at the top with a **`Refresh to Update`** button (your saved budgets remain safely intact in your browser).
- **Check manually anytime:** Click **`Backup → Check for Updates`** in the top-right menu.

---

## 3. How Your Budget Tables & Fee Calculator Work Together

Instead of keeping every budget table on one crowded sheet where adding a row pushes neighboring tables out of place, your budgets live in two clean tabs with **independent tables**:

| Tab | What Lives Here | Why It Helps |
| --- | --- | --- |
| **Fee Calculator** | Steps 1–4 + Right-hand Live Summary | Works out what you need to charge, tracks planned raises, models 2026 / 2027 taxes, and compares up to **5 Personal + Business combinations** at once. |
| **Personal Budget** | Monthly Personal Expenses + Annual Personal Bills (`÷ 12`) | Independent tables where adding or removing rows never shifts other sections. Feeds straight into Step 1 *"Take-home you need each month"*. |
| **Business Budget** | 4 independent cost tables + Card Processing Fee `%` | *(1) Annual Rates (`÷ 12`)*, *(2) Monthly Subscriptions*, *(3) Trainings, Travel & Supplies (`÷ 12`)*, *(4) Fixed & Variable Monthly Expenses*, plus scalable card processing `%`. |

### Working Like Excel (Plus Drag-and-Drop Reordering)
- **Click any cell to edit**: Click directly into any category name, dollar amount, or note to type. Press `Tab` to move across cells.
- **Drag rows to rearrange them**: Grab the **`⋮⋮`** handle on the left edge of any row to drag and reorder categories, subcategories, annual bills, subscriptions, or expenses cleanly within their own table (or focus the `⋮⋮` handle and press `↑` / `↓`). Your new row order saves automatically!
- **Add or remove rows safely**: Use **`+ Add Category`**, **`+ Sub`**, **`+ Add Annual Bill`**, or **`+ Add Subscription`** inside any table.
- **Test "what-if" cuts without deleting**: Uncheck the **`Use`** box on the left side of any row to temporarily exclude that expense and immediately see the impact on your fees. Check it again to bring it back.

---

## 4. Independent Personal & Business Profiles + Comparing Up to 5 Columns

**Personal Budget** and **Business Budget** profiles are completely independent — changing or creating a Personal profile never overwrites or locks a Business profile.

### Creating a New Budget Profile
1. Click **`+ New Budget Profile`** in the Fee Calculator bar (or **`+ New / Copy Profile`** on the Personal or Business Budget tab).
2. Enter a name (for example, `Cut Rent`, `Solo Office`, or `Low Overhead`).
3. Choose whether to **copy any existing Personal profile**, **start fresh**, or **skip Personal** — and the same for **Business**.
4. Optionally check **"Load into a new Fee Calculator comparison column"** to immediately compare it side by side.

### Mix & Match in the Fee Calculator (Up to 5 Columns)
- Each colored column card at the top of the **Fee Calculator** tab has two dropdowns: **`Pers:`** and **`Biz:`**.
- Pick any Personal profile + any Business profile for that column:
  - When both share the same name, the column displays the short name automatically.
  - When you mix different profiles, the column labels the combo — e.g., **`Cut Rent Pers / Baseline Biz`**.
- Click **`+ Add Comparison Column`** to add up to **5** colored columns (**Blue**, **Emerald**, **Amber**, **Rose**, **Violet**), or click `×` on a column card to remove it.
- Click the small **pencil icon** next to `Pers:` or `Biz:` (or the `Edit` link inside Step 1/Step 4) to jump straight to editing that profile.

### Reading Multi-Version Sentences
Whenever multiple columns are loaded, derived numbers inside narrative paragraphs appear as color-coded chips separated by slashes. Hover your mouse over any colored chip to see a tooltip naming which budget column it belongs to.

---

## 5. Comparing Client Load & Caseload Tabs (Step 2 + Floating Selector)

Want to test how charging at **12**, **15**, or **18 clients a week** changes the fees you need to charge — without losing your real client lineup?

- At the top of **Step 2 · Your clients and their fees**, your caseload lives in named **Client Profile tabs**. Each tab stores its own **Clients per week**, **Sessions a year**, and **Client Roster** rows together.
- Click **`+ New Tab`** to create a new tab (either copying an existing tab or starting blank).
- Whichever tab is selected in front drives all calculations across Steps 1, 3, 4, and the Summary panel.
- Use the **`Client Load Profile`** dropdown pinned on the right side of the screen to switch tabs anytime from anywhere on the page.
- **Step 3 (`How low can you slide?`)**: Each loaded budget column tracks its own independent **Target Average** automatically (`auto`), or lets you override individual columns.

---

## 6. Understanding Taxes (2026 & Preparing for 2027)

- All tax calculations are modeled for a **Single adult with no dependents in California**:
  - **Self-Employment Tax**: 15.3% on 92.35% of net profit (2026 Social Security cap `$184,500`, 0.9% Additional Medicare over `$200,000`, and 50% SE tax deduction).
  - **Federal Income Tax (2026)**: Single brackets (`10%`–`37%`), `$16,100` standard deduction, and 20% QBI small-business deduction (including SSTB phaseout above `$201,775`).
  - **California Income Tax**: Single brackets (`1%`–`12.3%`), `$5,706` standard deduction, and `$153` personal exemption credit.
  - **Deductible Retirement**: Any percentage set for Retirement in Step 1 lowers Federal & California income tax automatically.
- **2027 Tax Year Readiness**: At the bottom of **Step 4**, switch between **`2026`** and **`2027 (Ready)`** and open **`View / Customize 2027 Tax Parameters`** once 2027 IRS/FTB tables publish.

---

## 7. Saving, Quick Save & Backups

- Every edit, created profile, rename, row reorder, and client tab change saves **immediately as you type** in your browser (`Saved · <time>` appears in the top bar) — permanently preserved across reloads and browser restarts on both **Windows and Mac** across **Chrome, Edge, Brave, Arc, Safari, and Firefox** when using the hosted link.
- **Quick Save (`⌘S` on Mac / `Ctrl+S` on Windows)**: Immediately flushes local browser storage (or writes straight to your linked `.json` file if you linked one via **`Backup → Link Auto-Save File (Local Disk)`** in Chrome, Edge, or Arc).
- **Download Portable Backup**: Click **`Backup → Download Backup (.json)`** to export a file you can keep as a backup or load on another computer or browser.
- **Restore from Backup**: Click **`Backup → Restore from Backup File`** and pick your `.json` file (older backup files upgrade automatically!).
- **Reset Template**: Click **`Backup → Reset to Default Template`** to return to starter sample budgets.

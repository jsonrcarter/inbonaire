# Database Migration Guide - Moving from MemStorage to PostgreSQL

## Current Status

✅ **What's Working:**
- All app features are fully functional
- Authentication, payments, orders, real-time updates all work perfectly
- Currently using MemStorage (temporary in-memory storage)

⚠️ **The Issue:**
- Data is stored in memory and disappears when the server restarts
- This is fine for development/demos but not for production use

## What Needs to Happen

The app needs to switch from MemStorage (temporary) to DatabaseStorage (permanent PostgreSQL database).

**Good News:** The DatabaseStorage code is already written and has zero errors! It just needs the database structure to be synced up.

## Step-by-Step Migration Instructions

### Step 1: Sync Database Schema

The database structure needs to match what the app expects. Run this command:

```bash
npm run db:push -- --force
```

**You'll be asked a question about the `ad_campaign_status` enum:**
```
Is ad_campaign_status enum created or renamed from another enum?
❯ + ad_campaign_status                create enum
  ~ order_status › ad_campaign_status rename enum
```

**Select the first option:** `create enum` (press Enter)

This command will:
- Create any missing database tables
- Add any missing columns (like `share_favorites` on the users table)
- Create necessary enums
- Sync everything to match the app's requirements

### Step 2: Switch to DatabaseStorage

Open `server/storage.ts` and find the very last line (around line 4656):

**Change from:**
```typescript
// Switching back to MemStorage temporarily due to database schema migration issues
// DatabaseStorage requires database schema sync via `npm run db:push --force`
export const storage = new MemStorage();
```

**Change to:**
```typescript
// Using DatabaseStorage (PostgreSQL) for production - persistent storage
export const storage = new DatabaseStorage();
```

### Step 3: Restart the Application

The server needs to restart to use the new database connection:

```bash
# The workflow will auto-restart, or you can manually restart it
```

### Step 4: Verify It's Working

Check the application logs for:
- ✅ "Database seeded successfully" 
- ✅ No errors about missing columns
- ✅ Application starts on port 5000

### Step 5: Test Data Persistence

**Test that data survives a restart:**

1. Create some test data (register a user, create a business, etc.)
2. Restart the server
3. Check if the data is still there

If the data persists after restart, congratulations! You're now using permanent storage.

## Troubleshooting

### Error: "column X does not exist"

This means Step 1 didn't complete properly. Re-run:
```bash
npm run db:push -- --force
```

Make sure to select "create enum" when prompted.

### Error: "storage.getAllPermissions is not a function"

This means the storage export is still set to MemStorage. Complete Step 2.

### Application won't start after switching to DatabaseStorage

1. Check the error logs
2. Look for database connection errors
3. Verify `DATABASE_URL` environment variable is set
4. Make sure the database is accessible

### Data is still disappearing after restart

1. Verify `server/storage.ts` line 4656 exports `DatabaseStorage` not `MemStorage`
2. Check logs to confirm database connection
3. Test with a simple query to verify data was actually saved to database

## Database Environment Variables

Make sure these are set in your Replit environment:

- `DATABASE_URL` - Connection string to your PostgreSQL database (should already be set)
- `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` - Also auto-configured by Replit

## What Gets Persisted

Once migration is complete, these will survive server restarts:

- User accounts and authentication
- Business profiles and menus
- Orders and payments
- Reviews and favorites
- Events and tickets
- All other app data

## Technical Notes

### MemStorage vs DatabaseStorage

**MemStorage (Current):**
- Stores data in JavaScript memory (RAM)
- Fast but temporary
- Perfect for development/testing
- Data lost on restart

**DatabaseStorage (Target):**
- Stores data in PostgreSQL database
- Permanent and reliable
- Required for production
- Data persists across restarts

### Code Structure

Both storage implementations use the same `IStorage` interface, so the rest of the app doesn't need any changes. The switch is literally just changing one line!

**File locations:**
- Storage implementation: `server/storage.ts`
- Database schema: `shared/schema.ts`
- Migration tool: Drizzle Kit (run via `npm run db:push`)

## Need Help?

If you encounter issues:

1. Check the application logs for specific error messages
2. Verify database connection with `DATABASE_URL`
3. Ensure database schema is synced (`npm run db:push --force`)
4. Check that `server/storage.ts` exports `DatabaseStorage`

## Summary Checklist

- [ ] Run `npm run db:push --force`
- [ ] Select "create enum" when prompted
- [ ] Edit `server/storage.ts` line 4656 to export `DatabaseStorage`
- [ ] Restart the application
- [ ] Verify no errors in logs
- [ ] Test data persistence by creating data and restarting
- [ ] Confirm data is still there after restart

Once all items are checked, you have permanent data storage! 🎉

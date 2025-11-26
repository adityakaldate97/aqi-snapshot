# AQI Snapshot Demo Script

## Test Mock Mode
1. Open http://localhost:8080
2. Enter city: "Pune"
3. Keep "Mock" checkbox checked
4. Click Search
5. Should see random AQI data

## Test Cache
1. Search same city again
2. Should see "cached" indicator

## Test Different Cities
- Try: Mumbai, Delhi, Bangalore
- Each should return different mock data
```

6. Press **Ctrl + S** to save

---

## Done! Your file structure should now be:
```
aqi-snapshot/
  ├── .gitignore ✓
  ├── README.md ✓
  ├── backend-service/
  ├── frontend-ui/
  └── docs/
      └── demo.md ✓
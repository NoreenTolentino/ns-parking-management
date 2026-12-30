# Parking Management System

A parking lot management system built with HTML, CSS, and JavaScript. Issue tickets when vehicles enter, charge the right fee when they leave, print receipts, and see your occupancy and revenue at a glance.

**Live preview:**  https://noreentolentino.github.io/parking-management-system/

## Features

- Live parking map with free, occupied, and under-maintenance slots, grouped by zone
- Vehicle entry with plate number, vehicle type, driver details, and slot, and a numbered ticket
- Check-out with automatic fee, payment method (cash, GCash, card), and a printable receipt
- Fee rules you control: hourly rate per vehicle type, free grace period, and a daily maximum
- Parked now list with how long each vehicle has stayed and the fee so far
- Records of completed visits, searchable by plate, ticket, or name, and filterable by date
- Reports: revenue today and this month, revenue for the last 7 days, revenue by vehicle type, and average stay
- Slot management: add several slots at once, rename, move to another zone, or mark as under maintenance
- Demo staff login with the account pre-filled (admin / admin123), not real security
- Responsive layout for phones, tablets, and desktops
- Data saved in the browser (localStorage)

## How fees work

The first minutes (grace period) are free. After that, the stay is charged per started hour at the rate for the vehicle type, up to the daily maximum. Stays longer than a day are charged the daily maximum for each full day plus the remaining hours.

## Run

Open `index.html` in a browser, for example with Live Server.

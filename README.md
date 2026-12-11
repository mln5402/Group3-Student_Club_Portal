# Student Club Portal — IST 256, Group 3

A student club membership and merchandise website with product management, shopping cart, order finalization, billing, returns, and return approval.

## Run locally

Install Node.js 20 or newer and MongoDB Community Server. Start the MongoDB service, open this folder in VS Code, and run:

```powershell
npm.cmd install
npm.cmd start
```

Open http://localhost:8000. The database defaults to `student_club_portal_class_demo` to retain compatibility with the previously presented version. To use a separate database, copy `.env.example` to `.env` and change `MONGODB_URI`. Do not commit `.env` or `node_modules`.

Billing is simulated. No actual charges are made, and payment card details are not sent to the server. Use fictional data. This application is intended for local academic use, not a public production service.

## Group contributions and source

- Zaid Alkazemi — HTML page structure, billing/returns frontend integration and testing.
- Markell Norris — CSS and Bootstrap, database design and persistence testing.
- Benji Joseph — JavaScript, JSON, AJAX, Node.js and backend error handling.
- Adrian Caba — homepage, JavaScript, jQuery/AJAX, CRUD and React return approval.

The source was assembled with AI assistance from the submitted project PDFs and the later presentation HTML/CSS files. The screenshots are incomplete and include earlier revisions. The later HTML and CSS are retained for visual consistency; the JavaScript and Express routes are adapted and missing portions integrated, rather than claimed as verbatim original student code. The Mongoose definitions follow the database submission, with the additional IDs and fields required by the final interface. The third-party libraries retain their license notices. Follow the course's AI disclosure requirements.

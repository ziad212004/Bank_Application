# Planted vulnerabilities (ground truth for Semester 1 detection check and Semester 2 ranking)

| ID | Flaw | Where | Found by |
|----|------|-------|----------|
| VULN-01 | SQL injection (login bypass) | server.js POST /login | SAST, DAST |
| VULN-02 | Reflected XSS + SQL injection | server.js GET /search | SAST, DAST |
| VULN-03 | Hardcoded admin password, plaintext customer data | server.js /admin | SAST |
| VULN-04 | Hardcoded (fake) cloud key | server.js | SAST |
| VULN-05 | No CSRF protection, SQL built from input | server.js POST /transfer | SAST, DAST |
| VULN-06 | Prototype pollution (old lodash merge) | server.js POST /profile | SCA, SAST |
| VULN-07 | Weak session id (Math.random) | server.js | SAST |
| VULN-08 | Cookie without HttpOnly/Secure | server.js | DAST |
| VULN-09 | Error messages leak details | server.js | DAST |
| VULN-10 | End-of-life base image node:14-alpine | Dockerfile | Container scan |
| VULN-11 | Container runs as root | Dockerfile | Container scan |
| VULN-12 | Old vulnerable libraries (express, lodash, axios, handlebars, moment, minimist, request, jsonwebtoken, serialize-javascript) | package.json | SCA |

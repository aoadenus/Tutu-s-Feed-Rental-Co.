# Extra Credit: Deployment

Tutu's Feed & Rental Co. is deployed on Render using two web services:

- **Website:** [tutus-feed-rental-frontend.onrender.com](https://tutus-feed-rental-frontend.onrender.com)
- **Flask API health check:** [tutus-feed-rental-api.onrender.com/api/health](https://tutus-feed-rental-api.onrender.com/api/health)

The Node.js and Express frontend displays the website and sends requests to the Flask API. Flask connects to the existing AWS RDS MySQL database. The API requires a shared key in production, except for its health check, and the website requires a demo sign-in. Credentials are stored in Render environment variables and are not included here.

The services use Render's free plan and may take a minute to wake up after inactivity. Uploaded equipment images are stored on the frontend's local filesystem and can be lost when the service restarts, redeploys, or spins down.

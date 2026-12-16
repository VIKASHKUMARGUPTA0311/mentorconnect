# 1-on-1 Mentor-Student Platform

## Project Description

The 1-on-1 Mentor-Student Platform is a web-based application that connects mentors and students for 
individual learning sessions.

Mentors can schedule sessions with students, while students can join their scheduled sessions.

The platform provides real-time communication through chat, collaborative code editing, and video calling.

## Project Objective

To provide an interactive online learning environment where mentors can guide students through one-to-one sessions.


## Tech Stack

### Frontend

- Next.js
- TypeScript
- Tailwind CSS

### Backend 
- Node.js
- Express.js

### Database and Authentication
- Supabase
- PostgreSQL

### Real-Time Communication 
- Socket.io

### Video Calling
- WebRTC

### Code Editor
- Monaco Editor


## Features 
- Separate Mentor and Student accounts
- Mentor can Schedule sessions with students 
- one-to-one private learning sessions
- Real-time chat between Mentor and Student
- Collaborative code editor
- Video and audio calling 
- Individual session management

## Project Structure 
- Mentorship-Platform/
   - frontend
      - Next.js Application
      - TypeScript
      - Tailwind CSS
      - WebRTC
- backend/
   - Node.js
   - Express.js
   - Socket.io
- Database/
   - Supabase
   - PostgreSQL
- docs
   - ER-diagram.png
   - ER-Diagram.pdf
   - Architecture-Diagram.png
   - Architecture-Diagram.pdf
- README.md

## Setup Instruction




### Prerequisites

Before starting the project, install:

- Node.js
- npm
- Git
- Visual Studio Code (Recommended)

### Frontend Setup
1. open the frontend folder.

2. Install dependecies:
     npm install

3. Frontend Dependencies include:
     - next
     - react
     - react-dom
     - typescript
     - tailwindcss
     - socket.io-client
     - monaco-editor

4. Start the development server:
     npm run dev

5. Open the application in your browser:
       http://localhost:3000

### Backend Setup

1. open the backend folder.

2. Install dependecies:
    npm install
3. Backend dependencies include:
      - express
      - socket.io
      - @supabase/supabase-js
      - cors
      - dotenv

4. Start the  backend server:
      npm run dev

### Database Setup
- Create a Supabase project.
- Configure the PostgreSQL database.
- Add Supabase credential to the enviroment variables.


    Readme.md
# SkyFlow AI — Flight Support Chatbot Using NLP

A responsive college-project demo for a flight customer-support chatbot. It uses a modern airline-style interface, JavaScript intent detection, entity extraction, sentiment cues, sample flight search, demo reservations, FAQ support, and optional browser speech recognition.

## Run the project
1. Extract `SkyFlow_AI_Flight_Chatbot.zip`.
2. Open the `SkyFlow_AI_Flight_Chatbot` folder.
3. Double-click `index.html` to open it in a modern browser.
4. For the best voice-input support, try Chrome and allow microphone permission if prompted.

No package installation is needed. Internet is only used to load the optional Google Fonts; the app itself runs locally.

## Demo prompts
- `Find flights from Mumbai to Delhi under 5000`
- `Book a flight from Delhi to Bengaluru`
- `Check flight status for AI202`
- `What is the baggage allowance?`
- `How can I cancel my flight and get a refund?`
- `How do I check in online?`
- `I am frustrated about my delayed flight`
- `Help`

## NLP concepts demonstrated
- Intent detection: a lightweight keyword/phrase scoring baseline.
- Entity extraction: city names, budget, flight number, date words, passenger count.
- Sentiment cues: simple positive / neutral / needs-empathy keyword heuristic.
- Response routing: the detected intent chooses a relevant support response.
- Fallback: asks the user to rephrase unsupported questions.
- Multi-turn support is basic; it does not yet persist structured slots across all turns.

## Important limitations
- This is a student demonstration, not a production airline system.
- Flight routes, fares, times, status and booking references are sample data.
- It does not connect to airline APIs, process payments, issue tickets, check in passengers, or make real refunds.
- NLP intent confidence is a heuristic score, not a calibrated machine-learning probability.
- Baggage values are illustrative and should not be treated as airline policy.

## Suggested next step for a more research-oriented version
Add a Python backend (Flask/FastAPI), a real intent classifier trained on labelled example utterances, a FAQ knowledge base, and a database for demo bookings. Evaluate it using a small test set and report intent accuracy, precision, recall and a confusion matrix.
## 🌐 Live Demo

Experience the live project here:

🔗 https://skyflow-ai2006.netlify.app/

## Screenshots.docx

Here are some screenshots of my project:

![SkyFlow AI Screenshot](screenshots/Screenshots.docx)

## 👩‍💻 Developed By

**Shreen Dhananjay Jagnade**

Third Year BCA Student | Aspiring Cybersecurity Professional

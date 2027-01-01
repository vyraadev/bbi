"use strict";

// Set USE_DEMO to false once the FastAPI server is running.
const USE_DEMO = false;
const API_URL = "http://127.0.0.1:8000/api/review";


const SAMPLE = "Hey, we need a modern website built quickly. It should have a contact form and show our products. Make it user-friendly.";

const DEMO_RESULT = {
  score: 30,
  confirmed: [
    { text: "A contact form", quote: "It should have a contact form" },
    { text: "A product display section", quote: "show our products" }
  ],
  unclear: [
    { quote: "modern", note: "Style means different things to different people.", question: "Could you share two or three websites whose style you like?" },
    { quote: "quickly", note: "No date is given.", question: "What date do you need the website live?" },
    { quote: "user-friendly", note: "There is no way to test this yet.", question: "What should a visitor be able to do easily?" }
  ],
  missing: [
    { item: "Number of pages", question: "How many pages do you need?", must: true },
    { item: "Budget", question: "What budget do you have in mind?", must: true },
    { item: "Text and photos", question: "Who will provide the text and photos?", must: true },
    { item: "Definition of done", question: "What must work for you to call the project finished?", must: true },
    { item: "Hosting and domain", question: "Do you already have hosting and a domain name?", must: false }
  ]
};

const SAMPLE_BAKERY = "Hi, I run a bakery. I need a website where people can see our menu and place orders. Please finish it before Diwali.";

const BAKERY_RESULT = {
  score: 35,
  confirmed: [
    { text: "An online menu", quote: "see our menu" },
    { text: "Online ordering", quote: "place orders" }
  ],
  unclear: [
    { quote: "before Diwali", note: "No exact date is given.", question: "What exact date should the website be live?" }
  ],
  missing: [
    { item: "Payment method", question: "Should customers pay online or on delivery?", must: true },
    { item: "Budget", question: "What budget do you have in mind?", must: true },
    { item: "Menu text and photos", question: "Who will provide the menu details and photos?", must: true },
    { item: "Definition of done", question: "What must work for you to call the project finished?", must: true },
    { item: "Hosting and domain", question: "Do you already have hosting and a domain name?", must: false }
  ]
};

const DEMOS = new Map([[SAMPLE, DEMO_RESULT], [SAMPLE_BAKERY, BAKERY_RESULT]]);

async function requestReview(message) {
  if (USE_DEMO) {
    if (!DEMOS.has(message)) {
      throw new Error("Demo mode only reads the two sample messages. Connect the backend to review your own.");
    }
    await new Promise((done) => setTimeout(done, 400));
    return structuredClone(DEMOS.get(message));
  }

  let response;
  try {
    response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ message: message })
    });
  } catch (networkError) {
    throw new Error("Could not reach the server. Check that the backend is running.");
  }

  if (!response.ok) {
    throw new Error("The server could not review this message (error " + response.status + ").");
  }
  return response.json().catch(() => {
    throw new Error("The server sent a reply that could not be read.");
  });
}

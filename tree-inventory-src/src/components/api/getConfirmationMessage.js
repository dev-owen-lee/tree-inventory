const domeMessage = `
Thank you for booking your stay in our Dome Home ~ we’re excited to host you!

Here are a few important details about your reservation:

When you have an idea of your arrival time, just let us know—we’ll do our best to greet you in person! If possible, we’ll also get a fire started so the dome is warm and cozy when you arrive.

📍   Location: 47 Lawrence rd, Upper Kennetcook. NS 
📅   Check In: Anytime after 2pm 
📅   Check Out: Before 11am
🔑   Access: Driving along Lawrence rd, pass our farmhouse and down the hill until you see a greenhouse. Turn in there and around the red shipping container until you see the dome. Park anywhere there. And remember to take your shoes off inside.
🐾   Pets: Welcome! (but not on the bed please!)

---

📜 A Few Simple Guidelines  
To keep the space comfortable and available for future guests:  
- Please let us know asap if your plans change.
- Treat the space with care and respect.
- Smoking outside only. Look for a jar for butts.
---

💲 About Payment  
We don’t require upfront payment. Instead, after your stay we kindly ask for a **donation ** to help us maintain the space for everyone. If you would like to offer your donation through work-exchange (helping on the land) please let us know in advance. There is generally something to do (wood stacking, garden weeding, brush moving, cleaning, painting or building) but please reach out in advance so we can arrange this.

Your support makes it possible to keep offering this unique experience — thank you in advance!

---

We look forward to welcoming you. If you have any questions before your stay, just reply to this email. Or call 902 237 9291.

Warm regards,  
Aaron & Family
`;

const yurtMessage = `
Thank you for booking your stay in our Forest Yurt ~ we’re excited to host you!

Here are a few important details about your reservation:

When you have an idea of your arrival time, just let us know—we’ll do our best to greet you in person! If possible, we’ll also get a fire started so the yurt is warm and cozy when you arrive.

📍   Location: 47 Lawrence rd, Upper Kennetcook. NS 
📅   Check In: Anytime after 2pm 
📅   Check Out: Before 11am
🔑   Access: Driving along Lawrence rd, pass our farmhouse and down the hill until you see a greenhouse. Turn in there and you'll see a sign for yurt parking on the right (across from the red shipping container). After parking you can walk across the bridge and to the left, following the path into the trees and you'll find the yurt.
🐾   Pets: Welcome! (but not on the bed please!)

---

📜 A Few Simple Guidelines  
To keep the space comfortable and available for future guests:  
- Please let us know asap if your plans change.
- Treat the space with care and respect.
- Smoking outside only. Look for a jar for butts.
---

💲 About Payment  
We don’t require upfront payment. Instead, after your stay we kindly ask for a **donation ** to help us maintain the space for everyone. If you would like to offer your donation through work-exchange (helping on the land) please let us know in advance. There is generally something to do (wood stacking, garden weeding, brush moving, cleaning, painting or building) but please reach out in advance so we can arrange this.

Your support makes it possible to keep offering this unique experience — thank you in advance!

---

We look forward to welcoming you. If you have any questions before your stay, just reply to this email. Or call 902 237 9291.

Warm regards,  
Aaron & Family
`;
export const getConfirmationMessage = (rentalName) => {
  return rentalName === "Dome" ? domeMessage : yurtMessage;
};

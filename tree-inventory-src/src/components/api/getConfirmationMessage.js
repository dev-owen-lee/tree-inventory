const domeMessage = `
Thank you for booking your stay in our Dome Home — we’re excited to host you!

Here are a few important details about your reservation:

📍   Location: 47 Lawrence rd, Upper Kennetcook. NS 
📅   Check In: 3pm  
🔑   Access: Driving along Lawrence rd the dome is on the left, you can't miss it! Follow the signs to parking.
🐾   Pets: Welcome!

---

📜 A Few Simple Guidelines  
To keep the space comfortable and available for future guests:  
- Please arrive on time and let us know if your plans change.  
- Treat the space with care and respect.  

---

💲 About Payment  
We don’t require upfront payment. Instead, after your stay we kindly ask for a **donation** to help us maintain the space for everyone.

Your support makes it possible to keep offering this unique experience — thank you in advance!

---

We look forward to welcoming you. If you have any questions before your stay, just reply to this email.

Warm regards,  
Aaron & Family
`;

const yurtMessage = `
Thank you for booking your stay in our Forest Yurt— we’re excited to host you!

Here are a few important details about your reservation:

📍   Location: 47 Lawrence rd, Upper Kennetcook. NS 
📅   Check In: 3pm  
🔑   Access: Driving along Lawrence rd, you'll see the dome on your left. Follow the signs that say YURT!
🐾   Pets: Welcome!

---

📜 A Few Simple Guidelines  
To keep the space comfortable and available for future guests:  
- Please arrive on time and let us know if your plans change.  
- Treat the space with care and respect.  

---

💲 About Payment  
We don’t require upfront payment. Instead, after your stay we kindly ask for a **donation ** to help us maintain the space for everyone.

Your support makes it possible to keep offering this unique experience — thank you in advance!

---

We look forward to welcoming you. If you have any questions before your stay, just reply to this email.

Warm regards,  
Aaron & Family
`;
export const getConfirmationMessage = (rentalName) => {
  return rentalName === "dome" ? domeMessage : yurtMessage;
};

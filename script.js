// ==========================================
// BUKENE YARD PI MUSIC - script.js
// Sign In + Authenticate + Pi Payment + Iframe Bridge
// ==========================================

const PI_CONFIG = {
  sandbox: true, // Badilisha kuwa false ukishakuwa tayari kwa Mainnet
  iframeOrigin: "https://bukeneyard-pi-music.lovable.app",
  // Weka URL ya backend yako hapa ikiwa unatumia server kuthibitisha/kukamilisha malipo.
  // Ukiacha tupu (""), code itafanya kazi upande wa frontend kwa majaribio ya awali.
  backendUrl: ""
};

let piSession = null;

// 1. Anzisha Pi SDK
function initPi() {
  if (!window.Pi) {
    console.error("Pi SDK haijapakiwa. Hakikisha <script src=\"https://sdk.minepi.com/pi-sdk.js\"></script> ipo kabla ya script.js.");
    return false;
  }

  window.Pi.init({
    version: "2.0",
    sandbox: PI_CONFIG.sandbox
  });

  console.log("Pi SDK tayari. Sandbox:", PI_CONFIG.sandbox);
  return true;
}

// 2. Kushughulikia malipo ambayo hayajakamilika (Incomplete Payments)
async function handleIncompletePayment(payment) {
  console.warn("Incomplete payment imepatikana:", payment);

  if (PI_CONFIG.backendUrl) {
    try {
      await fetch(`${PI_CONFIG.backendUrl}/incomplete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment })
      });
    } catch (err) {
      console.error("Hitilafu kutuma incomplete payment kwenye server:", err);
    }
  }

  notifyIframe("PI_INCOMPLETE_PAYMENT", { payment });
}

// 3. Pi Sign In & Authenticate
async function piSignIn() {
  if (!window.Pi && !initPi()) {
    throw new Error("Pi SDK haipatikani.");
  }

  const scopes = ["username", "payments"];
  const auth = await window.Pi.authenticate(scopes, handleIncompletePayment);
  piSession = auth;

  console.log("Ameingia kwa mafanikio:", auth.user.username);

  if (PI_CONFIG.backendUrl) {
    const res = await fetch(`${PI_CONFIG.backendUrl}/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: auth.accessToken,
        user: auth.user
      })
    });

    if (!res.ok) {
      throw new Error("Uthibitishaji wa Sign In kwenye server umeshindwa.");
    }
  }

  notifyIframe("PI_AUTH_SUCCESS", {
    user: auth.user,
    accessToken: auth.accessToken
  });

  return auth;
}

// 4. Pi Payment (inaunganisha Sign In kiotomatiki endapo hujafanya Sign In)
async function piPay({ amount, memo, metadata = {} }) {
  if (!window.Pi && !initPi()) {
    throw new Error("Pi SDK haipatikani.");
  }

  // Hakikisha mtumiaji amefanya Sign In / Authenticate kwanza
  if (!piSession) {
    await piSignIn();
  }

  const paymentData = {
    amount: Number(amount),
    memo: memo || "Malipo ya Bukene Yard Pi Music",
    metadata: {
      app: "Bukene Yard Pi Music",
      username: piSession?.user?.username || null,
      ...metadata
    }
  };

  return new Promise((resolve, reject) => {
    window.Pi.createPayment(paymentData, {
      onReadyForServerApproval: async function (paymentId) {
        console.log("onReadyForServerApproval -> paymentId:", paymentId);

        if (PI_CONFIG.backendUrl) {
          try {
            const res = await fetch(`${PI_CONFIG.backendUrl}/approve`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ paymentId })
            });
            if (!res.ok) {
              return reject(new Error("Server approval imeshindwa."));
            }
          } catch (err) {
            return reject(err);
          }
        }

        notifyIframe("PI_PAYMENT_APPROVED_STEP", { paymentId });
      },

      onReadyForServerCompletion: async function (paymentId, txid) {
        console.log("onReadyForServerCompletion -> paymentId:", paymentId, "txid:", txid);

        let serverData = null;
        if (PI_CONFIG.backendUrl) {
          try {
            const res = await fetch(`${PI_CONFIG.backendUrl}/complete`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ paymentId, txid, metadata: paymentData.metadata })
            });
            serverData = await res.json();
            if (!res.ok) {
              return reject(new Error(serverData.message || "Server completion imeshindwa."));
            }
          } catch (err) {
            return reject(err);
          }
        }

        const result = { paymentId, txid, serverData };
        notifyIframe("PI_PAYMENT_SUCCESS", result);
        resolve(result);
      },

      onCancel: function (paymentId) {
        console.log("Malipo yameghairiwa:", paymentId);
        notifyIframe("PI_PAYMENT_CANCELLED", { paymentId });
        reject(new Error("Malipo yameghairiwa na mtumiaji."));
      },

      onError: function (error, payment) {
        console.error("Hitilafu wakati wa malipo:", error, payment);
        notifyIframe("PI_PAYMENT_ERROR", {
          error: error?.message || "Hitilafu ya malipo ya Pi.",
          payment
        });
        reject(error);
      }
    });
  });
}

// 5. Kazi msaidizi: Sign In halafu lipa moja kwa moja kwa mwito mmoja
async function piSignInAndPay({ amount, memo, metadata = {} }) {
  await piSignIn();
  return piPay({ amount, memo, metadata });
}

// 6. Tuma ujumbe kwenda ndani ya iframe
function notifyIframe(type, payload = {}) {
  const iframe = document.querySelector("iframe");
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.postMessage({ type, ...payload }, PI_CONFIG.iframeOrigin);
  }
}

// 7. Pokea maombi kutoka ndani ya iframe (Lovable app)
window.addEventListener("message", async (event) => {
  if (event.origin !== PI_CONFIG.iframeOrigin) return;

  const msg = event.data;
  if (!msg || !msg.type) return;

  try {
    if (msg.type === "PI_LOGIN") {
      await piSignIn();
    } else if (msg.type === "PI_PAY") {
      await piPay({
        amount: msg.amount,
        memo: msg.memo,
        metadata: msg.metadata
      });
    } else if (msg.type === "PI_LOGIN_AND_PAY") {
      await piSignInAndPay({
        amount: msg.amount,
        memo: msg.memo,
        metadata: msg.metadata
      });
    }
  } catch (err) {
    console.error("Hitilafu kushughulikia ujumbe wa iframe:", err);
  }
});

// 8. Anzisha SDK ukurasa ukishapakiwa
document.addEventListener("DOMContentLoaded", () => {
  initPi();
});

// Fanya functions zipatikane kwenye window endapo utaziita moja kwa moja
window.BukenePi = {
  initPi,
  piSignIn,
  piPay,
  piSignInAndPay
};

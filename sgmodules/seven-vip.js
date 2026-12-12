var qx7Body = $response.body || "";
var qx7Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function qx7Utf8Decode(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length;) {
    var a = bytes[i++];
    if (a < 128) {
      out += String.fromCharCode(a);
    } else if (a < 224 && i < bytes.length) {
      out += String.fromCharCode(((a & 31) << 6) | (bytes[i++] & 63));
    } else if (a < 240 && i + 1 < bytes.length) {
      out += String.fromCharCode(((a & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63));
    } else if (i + 2 < bytes.length) {
      var cp = ((a & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
      cp -= 65536;
      out += String.fromCharCode(55296 + (cp >> 10), 56320 + (cp & 1023));
    }
  }
  return out;
}

function qx7Utf8Encode(text) {
  var bytes = [];
  for (var i = 0; i < text.length; i++) {
    var cp = text.charCodeAt(i);
    if (cp >= 55296 && cp <= 56319 && i + 1 < text.length) {
      var low = text.charCodeAt(++i);
      cp = 65536 + ((cp - 55296) << 10) + (low - 56320);
    }
    if (cp < 128) {
      bytes.push(cp);
    } else if (cp < 2048) {
      bytes.push(192 | (cp >> 6), 128 | (cp & 63));
    } else if (cp < 65536) {
      bytes.push(224 | (cp >> 12), 128 | ((cp >> 6) & 63), 128 | (cp & 63));
    } else {
      bytes.push(240 | (cp >> 18), 128 | ((cp >> 12) & 63), 128 | ((cp >> 6) & 63), 128 | (cp & 63));
    }
  }
  return bytes;
}

function qx7Decode(text) {
  var clean = text.replace(/\s/g, "");
  var bytes = [];
  for (var i = 0; i < clean.length; i += 4) {
    var a = qx7Alphabet.indexOf(clean.charAt(i));
    var b = qx7Alphabet.indexOf(clean.charAt(i + 1));
    var c = clean.charAt(i + 2) === "=" ? 0 : qx7Alphabet.indexOf(clean.charAt(i + 2));
    var d = clean.charAt(i + 3) === "=" ? 0 : qx7Alphabet.indexOf(clean.charAt(i + 3));
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error("invalid base64");
    bytes.push((a << 2) | (b >> 4));
    if (clean.charAt(i + 2) !== "=") bytes.push(((b & 15) << 4) | (c >> 2));
    if (clean.charAt(i + 3) !== "=") bytes.push(((c & 3) << 6) | d);
  }
  return qx7Utf8Decode(bytes);
}

function qx7Encode(text) {
  var bytes = qx7Utf8Encode(text);
  var out = "";
  for (var i = 0; i < bytes.length; i += 3) {
    var a = bytes[i];
    var hasB = i + 1 < bytes.length;
    var hasC = i + 2 < bytes.length;
    var b = hasB ? bytes[i + 1] : 0;
    var c = hasC ? bytes[i + 2] : 0;
    out += qx7Alphabet.charAt(a >> 2);
    out += qx7Alphabet.charAt(((a & 3) << 4) | (b >> 4));
    out += hasB ? qx7Alphabet.charAt(((b & 15) << 2) | (c >> 6)) : "=";
    out += hasC ? qx7Alphabet.charAt(c & 63) : "=";
  }
  return out;
}

try {
  if (!qx7Body) {
    $done({});
  } else {
    var wasBase64 = $response.headers["Content-Type"] === "application/octet-stream" || $response.headers["content-type"] === "application/octet-stream" || !/^\s*[\[{]/.test(qx7Body);
    var obj = JSON.parse(wasBase64 ? qx7Decode(qx7Body) : qx7Body);
    if (!obj || obj.errors) {
      $done({});
    } else {
      var forever = 4102444800;
      var purchases = Array.isArray(obj.subscription_purchases) ? obj.subscription_purchases : [];
      if (!purchases.length) {
        purchases.push({
          sku_identifier: "S_Club_G_12Months",
          period: "P1Y",
          purchased_at: { timestamp: Math.floor(Date.now() / 1000), offset: 0 },
          expires_at: { timestamp: forever, offset: 0 },
          grace_period_days: 0,
          auto_renew: false,
          status: "normal",
          store: "app_store",
          sandbox: false,
          ownership: "purchased",
          is_referral: false,
          gifted: false,
          is_bundle: false,
          app: "seven",
          auto_renew_sku_identifier: "S_Club_G_12Months"
        });
      }
      for (var i = 0; i < purchases.length; i++) {
        purchases[i].expires_at = { timestamp: forever, offset: 0 };
        purchases[i].status = "normal";
        purchases[i].ownership = "purchased";
        purchases[i].auto_renew = false;
        purchases[i].sandbox = false;
        delete purchases[i].cancelled_at;
      }
      obj.subscription_purchases = purchases;
      obj.subscription_purchases_state = forever;
      obj.has_valid_purchases = true;
      obj.has_unauthorized_sandbox_purchases = false;
      var output = JSON.stringify(obj);
      $done({ body: wasBase64 ? qx7Encode(output) + "\n" : output });
    }
  }
} catch (e) {
  $done({});
}

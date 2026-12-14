# OTA अपडेट हैंडलिंग (Expo Updates & EAS Update)

यह दस्तावेज़ **LSA Digital Student App** (`c:\Ullas\student-application`) में OTA (Over-The-Air) अपडेट सिस्टम कैसे कॉन्फ़िगर किया गया है, ऐप लॉन्च पर अपडेट कैसे हैंडल होता है, और कौन-से बदलाव OTA से भेजे जा सकते हैं — इसका पूरा विवरण देता है।

---

## 1. प्रोजेक्ट कॉन्फ़िगरेशन

### `app.json` (`expo.updates` & `runtimeVersion`)
- **`expo.version`**: `"1.0.4"`
- **`updates.enabled`**: `true`
- **`updates.checkAutomatically`**: `"ON_LOAD"` (ऐप खुलने पर अपडेट चेक करता है)
- **`updates.fallbackToCacheTimeout`**: `0` (तुरंत कैश्ड बंडल से ऐप स्टार्ट करता है)
- **`updates.url`**: `https://u.expo.dev/b4b3f374-2568-46e4-95aa-8eac9c285128`
- **`runtimeVersion.policy`**: `"appVersion"` (यानी `1.0.4` वाले सभी नेटिव बिल्ड्स को `1.0.4` वाला OTA अपडेट मिलेगा)
- **`extra.eas.projectId`**: `b4b3f374-2568-46e4-95aa-8eac9c285128`

### `eas.json` (बिल्ड और अपडेट चैनल्स)
| प्रोफ़ाइल | Channel | विवरण |
| --- | --- | --- |
| `development` | `development` | Dev Client इंटरनल टेस्टिंग |
| `preview` | `preview` | इंटरनल APK टेस्टिंग (`buildType: "apk"`) |
| `production` | `production` | Play Store / App Store रिलीज़ (`autoIncrement: true`) |

### `package.json`
- **`expo-updates`**: `~57.0.29`

---

## 2. ऐप के अंदर OTA अपडेट हैंडलिंग (`useAutoUpdate.ts` & `_layout.tsx`)

ऐप की रूट फाइल `src/app/_layout.tsx` में `useAutoUpdate()` हुक कॉल किया जाता है, जो `src/hooks/useAutoUpdate.ts` में डिफ़ाइन है:

1. **कब चलता है**: केवल नेटिव रिलीज़ बिल्ड में (`Platform.OS !== 'web' && !__DEV__`)।
2. **Splash Window (3 सेकंड)**:
   - `SPLASH_UPDATE_TIMEOUT_MS = 3000` (3 सेकंड) का टाइमर चलता है।
   - `Updates.checkForUpdateAsync()` से सर्वर पर नया OTA बंडल चेक होता है।
   - नया अपडेट मिलने पर `Updates.fetchUpdateAsync()` से बैकग्राउंड में डाउनलोड होता है।
3. **Seamless Apply (बिना स्क्रीन झटके के)**:
   - अगर डाउनलोड **3 सेकंड के अंदर** (जब तक स्प्लैश स्क्रीन दिख रही है) पूरा हो जाए (`result.isNew && splashActive`), तो `Updates.reloadAsync()` से ऐप तुरंत नए वर्ज़न के साथ रीलोड हो जाता है।
   - अगर डाउनलोड में **3 सेकंड से ज़्यादा** समय लगे, तो टाइमर ऐप को सामान्य रूप से खोल देता है और डाउनलोड हुआ अपडेट **अगली बार ऐप खोलने पर** अपने-आप लागू हो जाता है (ताकि यूज़र की चलती हुई स्क्रीन बीच में रीस्टार्ट न हो)।
4. **Error Safe**: नेटवर्क न होने या OTA एरर आने पर `try/catch` एरर को संभाल लेता है और ऐप सामान्य रूप से खुल जाता है।

---

## 3. कौन-से बदलाव OTA से होंगे और कौन-से नहीं?

| बदलाव का प्रकार | OTA (`eas update`) से होगा? | कारण / नोट |
| --- | --- | --- |
| UI / UX डिज़ाइन बदलाव | **Yes** | केवल JS/TS और स्टाइल बदलाव |
| नई स्क्रीन्स / कंपोनेंट्स | **Yes** | Expo Router रूट्स और JS बंडल में आते हैं |
| एनिमेशन (मौजूदा लाइब्रेरी से) | **Yes** | `react-native-reanimated` पहले से बिल्ड में है |
| API इंटीग्रेशन / हुक्स / लॉजिक | **Yes** | JavaScript लेयर का हिस्सा है |
| JS / TypeScript बग फिक्स | **Yes** | तुरंत OTA से पुश हो जाता है |
| इमेज व फॉन्ट एसेट्स (JS assets) | **Yes** | Metro बंडल के साथ अपलोड होते हैं |
| नया नेटिव पैकेज (`package.json`) | **No (नया AAB/IPA ज़रूरी)** | नेटिव कोड पुराने Play Store बिल्ड में नहीं होता |
| `app.json` Permissions / Intent Filters / Plugins | **No (नया AAB/IPA ज़रूरी)** | AndroidManifest / Info.plist केवल नए बिल्ड में बदलते हैं |
| App Launcher Icon / Splash Native Config | **No (नया AAB/IPA ज़रूरी)** | नेटिव रिसोर्स के रूप में कम्पाइल होते हैं |
| `expo.version` या Expo SDK अपग्रेड | **No (नया AAB/IPA ज़रूरी)** | `runtimeVersion` बदलने पर पुराना बिल्ड नया OTA नहीं लेगा |
| `eas.projectId` / `updates.url` बदलना | **No (नया AAB/IPA ज़रूरी)** | पुराना बिल्ड पुराने `projectId` से जुड़ा होता है |

---

## 4. OTA अपडेट भेजने की कमांड्स

### Production (Play Store यूजर्स के लिए)
```bash
npx eas-cli@latest update --channel production --platform android --environment production --message "UI and bug fixes"
```

### Preview (APK टेस्टिंग के लिए)
```bash
npx eas-cli@latest update --channel preview --platform android --environment preview --message "Preview test update"
```

---

## 5. इस प्रोजेक्ट के महत्वपूर्ण Native / Config नियम (OTA Compatibility Check)

पुराने Google Play AAB पर `eas update` सफलतापूर्वक चलाने के लिए नीचे दिए गए 3 Native/Config बदलाव OTA में **शामिल नहीं** किए जाने चाहिए (इनके लिए नया AAB बिल्ड ज़रूरी होता है):

1. **नए Native पैकेज (`package.json`)**:
   - `expo-application` (`~57.0.3`) और `expo-hinge` (`^58.0.2`) नए जुड़े हैं।
   - **प्रोजेक्ट स्थिति**: `package.json` में ये दोनों पैकेज जुड़ चुके हैं और [`src/hooks/useResponsiveLayout.ts`](src/hooks/useResponsiveLayout.ts) में `useHinge()` सक्रिय है — इसलिए इन नेटिव मॉड्यूल्स के लिए **नया AAB/IPA बिल्ड** बनाकर रिलीज़ करना आवश्यक है।
2. **Android App Links / Intent Filters (`app.json`)**:
   - `android.intentFilters` (`livescience.topgrowth.in` के `/download`, `/r/`, `/referral` लिंक) और `ios.associatedDomains` नेटिव मेनिफ़ेस्ट बदलाव हैं, जो सिर्फ़ नए AAB/IPA बिल्ड में आते हैं।
   - **प्रोजेक्ट स्थिति**: `app.json` में अभी कोई `intentFilters` या `associatedDomains` नहीं जुड़े हैं (OTA सुरक्षित है)।
3. **EAS `projectId` और `updates.url` (`app.json`)**:
   - पुराने `projectId` (`b4b3f374-2568-46e4-95aa-8eac9c285128`) से बने Play Store AAB पर किसी दूसरे `projectId` (जैसे `3c475183-e428-4412-8016-1afff63a0d5a`) का `eas update` नहीं जाएगा।
   - **प्रोजेक्ट स्थिति**: `app.json` में `updates.url` और `extra.eas.projectId` दोनों `b4b3f374-2568-46e4-95aa-8eac9c285128` पर सेट हैं।

---

## 6. ध्यान रखने योग्य ज़रूरी नियम
1. OTA अपडेट भेजने से पहले हमेशा **`npx expo lint`** चलाकर सुनिश्चित करें कि कोई सिंटैक्स या लिंट एरर नहीं है।
2. `app.json` में `version` (`1.0.4`), `updates.url`, और `extra.eas.projectId` (`b4b3f374-2568-46e4-95aa-8eac9c285128`) वही रहने चाहिए जो Play Store पर लाइव AAB में थे।
3. अगर किसी नेटिव लाइब्रेरी को अभी पुराने Play Store AAB में शामिल नहीं किया गया है, तो JS कोड में उसका सीधा उपयोग न करें — वरना OTA के बाद ऐप क्रैश हो सकता है।

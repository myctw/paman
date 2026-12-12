// 分帳用的 Firebase 設定。
// 在 Firebase 後台「專案設定 → 一般 → 你的應用程式 → SDK 設定與配置」複製 firebaseConfig 貼到下面。
// 這些值本來就會出現在網頁上,不是密碼;資料安全由 firestore.rules 把關。
// apiKey 留空時,分帳頁會以「示範模式」運作:資料只存在這台裝置的瀏覽器裡。
export const firebaseConfig = {
  apiKey: "AIzaSyB0_DF0i0WbetPnqaMP5B0K8ijoX2jPqPw",
  authDomain: "pieshare-d36ef.firebaseapp.com",
  projectId: "pieshare-d36ef",
  appId: "1:779822352322:web:ef7d31c26ee5d37797f85b"
};

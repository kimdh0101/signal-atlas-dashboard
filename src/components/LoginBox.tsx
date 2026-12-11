import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

/** 분석자 로그인. 로그인해야 공개 승인·개념 병합 같은 결정이 DB 에 기록된다. */
export default function LoginBox() {
  const [email, setEmail] = useState<string | null>(null);
  const [form, setForm] = useState({ email: "", pw: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    supabase!.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => setEmail(s?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  if (email) return (
    <div className="login"><small>분석자</small><b>{email}</b>
      <button className="btn sm" onClick={() => supabase!.auth.signOut()}>로그아웃</button></div>
  );
  return (
    <form className="login" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase!.auth.signInWithPassword({ email: form.email, password: form.pw });
      setMsg(error ? "로그인 실패: " + error.message : "");
    }}>
      <small>분석자 로그인</small>
      <input placeholder="이메일" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input placeholder="비밀번호" type="password" value={form.pw} onChange={(e) => setForm({ ...form, pw: e.target.value })} />
      <button className="btn sm primary">로그인</button>
      {msg && <small className="err">{msg}</small>}
    </form>
  );
}

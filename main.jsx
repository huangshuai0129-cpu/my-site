import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import "./index.css";

// ===== 改这里：你的个人信息 =====
const ME = {
  name: "你的名字",
  intro: "一句话介绍自己：你在做什么，喜欢什么。",
  links: [["邮箱", "mailto:you@example.com"], ["GitHub", "https://github.com/"]],
  projects: [
    { title: "项目一", desc: "它解决了什么问题。", url: "#" },
    { title: "项目二", desc: "你在其中做了什么。", url: "#" },
  ],
};

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env;
const supabase = url && key ? createClient(url, key) : null;

// ===== shadcn/ui 风格组件（内联精简版） =====
const cn = (...a) => twMerge(clsx(a));
const Button = ({ variant = "default", className, ...props }) => (
  <button
    className={cn(
      "h-10 rounded-md px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50",
      variant === "default" && "bg-brand text-white",
      variant === "outline" && "border border-slate-300 bg-white",
      className
    )}
    {...props}
  />
);
const field = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-brand";
const Input = (props) => <input className={field} {...props} />;
const Textarea = (props) => <textarea className={field} {...props} />;
const Card = ({ className, ...props }) => (
  <div className={cn("rounded-xl border border-slate-200 bg-white p-4", className)} {...props} />
);

function Guestbook() {
  const [user, setUser] = useState(null);
  const [list, setList] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(request) {
    setBusy(true);
    const { error } = await request;
    setError(error?.message ?? "");
    setBusy(false);
    return !error;
  }

  async function load() {
    const { data, error } = await supabase
      .from("messages").select("*")
      .order("created_at", { ascending: false }).limit(50);
    if (error) setError(error.message);
    else setList(data);
  }

  useEffect(() => {
    load();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  function handleAuth(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const creds = { email: form.get("email"), password: form.get("password") };
    const isSignUp = e.nativeEvent.submitter?.value === "up";
    run(isSignUp ? supabase.auth.signUp(creds) : supabase.auth.signInWithPassword(creds));
  }

  async function handleSend(e) {
    e.preventDefault();
    const el = e.currentTarget;
    const form = new FormData(el);
    const row = { name: form.get("name").trim(), content: form.get("content").trim() };
    if (await run(supabase.from("messages").insert(row))) {
      el.reset();
      load();
    }
  }

  async function remove(id) {
    if (await run(supabase.from("messages").delete().eq("id", id))) load();
  }

  return (
    <div className="space-y-3">
      {user ? (
        <form key="send" onSubmit={handleSend} className="space-y-2">
          <Input name="name" placeholder="昵称" maxLength={20} required />
          <Textarea name="content" placeholder="想说点什么" maxLength={300} rows={3} required />
          <div className="flex gap-2">
            <Button disabled={busy}>发布留言</Button>
            <Button type="button" variant="outline" onClick={() => run(supabase.auth.signOut())}>退出登录</Button>
          </div>
        </form>
      ) : (
        <form key="auth" onSubmit={handleAuth} className="space-y-2">
          <Input name="email" type="email" placeholder="邮箱" required />
          <Input name="password" type="password" placeholder="密码（至少 6 位）" minLength={6} required />
          <div className="flex gap-2">
            <Button value="in" disabled={busy}>登录后留言</Button>
            <Button value="up" variant="outline" disabled={busy}>注册</Button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-700">操作失败：{error}</p>}
      {list.length === 0 && <p className="text-slate-600">还没有留言，来写第一条。</p>}
      {list.map((m) => (
        <Card key={m.id}>
          <p className="whitespace-pre-wrap break-words">{m.content}</p>
          <div className="mt-2 flex justify-between text-sm text-slate-500">
            <span>{m.name}，{new Date(m.created_at).toLocaleDateString("zh-CN")}</span>
            {user?.id === m.user_id && <button onClick={() => remove(m.id)}>删除</button>}
          </div>
        </Card>
      ))}
    </div>
  );
}

function App() {
  return (
    <main className="mx-auto max-w-xl space-y-10 px-4 py-6">
      <header className="rounded-2xl bg-brand p-6 text-white">
        <h1 className="text-5xl font-black">{ME.name}</h1>
        <p className="mt-3 text-lg leading-relaxed">{ME.intro}</p>
        <nav className="mt-5 flex flex-wrap gap-2">
          {ME.links.map(([label, href]) => (
            <a key={label} href={href} className="rounded-full bg-sun px-4 py-2 text-sm font-bold text-ink">{label}</a>
          ))}
        </nav>
      </header>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">作品</h2>
        {ME.projects.map((p) => (
          <a key={p.title} href={p.url} className="block border-l-4 border-sun pl-4">
            <h3 className="text-lg font-bold">{p.title}</h3>
            <p className="text-slate-600">{p.desc}</p>
          </a>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">留言板</h2>
        {supabase ? <Guestbook /> : <Card>留言板还没连接 Supabase，请先填写环境变量。</Card>}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);

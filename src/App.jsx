import { useEffect, useMemo, useState } from "react";
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from "chart.js";
import { Doughnut, Bar } from "react-chartjs-2";

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const CATEGORY_ORDER = ["食費", "日用品", "外食", "交通費", "その他"];

function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem("receiptData");
    if (saved) {
      setItems(JSON.parse(saved));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("receiptData", JSON.stringify(items));
  }, [items]);

  const totalsByCategory = useMemo(() => {
    return items.reduce((acc, item) => {
      const key = CATEGORY_ORDER.includes(item.category) ? item.category : "その他";
      acc[key] = (acc[key] || 0) + Number(item.amount || 0);
      return acc;
    }, {});
  }, [items]);

  const totalsByMonth = useMemo(() => {
    return items.reduce((acc, item) => {
      const date = item.date ? new Date(item.date) : new Date();
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      acc[key] = (acc[key] || 0) + Number(item.amount || 0);
      return acc;
    }, {});
  }, [items]);

  const categoryChartData = {
    labels: CATEGORY_ORDER,
    datasets: [
      {
        label: "カテゴリ別支出",
        data: CATEGORY_ORDER.map((key) => totalsByCategory[key] || 0),
        backgroundColor: ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#6b7280"]
      }
    ]
  };

  const monthLabels = Object.keys(totalsByMonth).sort();
  const monthChartData = {
    labels: monthLabels,
    datasets: [
      {
        label: "月別支出",
        data: monthLabels.map((key) => totalsByMonth[key] || 0),
        backgroundColor: "#2563eb"
      }
    ]
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setMessage("");
    setLoading(true);
    setImagePreview(URL.createObjectURL(file));

    try {
      // 画像をBase64に変換
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64String = e.target.result.split(",")[1]; // データURL形式から純粋なBase64を抽出

        try {
          const response = await fetch("/api/parse-receipt", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              imageBase64: base64String,
              fileName: file.name
            })
          });

          const result = await response.json();

          if (!response.ok) {
            setMessage(result.error || "読み取りに失敗しました。");
            setLoading(false);
            return;
          }

          if (!result.items || result.items.length === 0) {
            setMessage("レシートからデータを抽出できませんでした。");
            setLoading(false);
            return;
          }

          setItems((current) => [...current, ...result.items]);
          setMessage("読み取り成功しました。項目を一覧に追加しました。");
          setLoading(false);
        } catch (error) {
          console.error(error);
          setMessage("サーバーとの通信でエラーが発生しました。");
          setLoading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error(error);
      setMessage("ファイル読み込みエラー。");
      setLoading(false);
    }
  };

  const clearData = () => {
    setItems([]);
    setMessage("データをクリアしました。");
  };

  return (
    <div className="app-shell">
      <header>
        <h1>レシート収支管理</h1>
        <p>レシート画像をアップロードして支出を自動分類・集計します。</p>
      </header>

      <section className="upload-section">
        <label className="file-label">
          レシート画像を選択
          <input type="file" accept="image/*" onChange={handleFileChange} />
        </label>
        {loading && <p className="status">読み取り中...</p>}
        {message && <p className="status">{message}</p>}
        {imagePreview && (
          <div className="preview-box">
            <img src={imagePreview} alt="レシートプレビュー" />
          </div>
        )}
      </section>

      <section className="charts">
        <div className="chart-card">
          <h2>カテゴリ別支出</h2>
          <Doughnut data={categoryChartData} />
        </div>
        <div className="chart-card">
          <h2>月別支出</h2>
          <Bar data={monthChartData} options={{ responsive: true }} />
        </div>
      </section>

      <section className="table-section">
        <div className="table-header">
          <h2>登録済み支出一覧</h2>
          <button className="clear-button" onClick={clearData}>全件クリア</button>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>日付</th>
                <th>商品名</th>
                <th>金額</th>
                <th>カテゴリ</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan="4" className="empty-row">データがありません。</td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={`${item.name}-${index}`}>
                    <td>{item.date || "-"}</td>
                    <td>{item.name || "-"}</td>
                    <td>¥{item.amount || 0}</td>
                    <td>{item.category || "その他"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default App;

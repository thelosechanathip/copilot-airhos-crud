import axios from 'axios'

export const api = axios.create({
  baseURL: "https://683aecfd43bb370a86742c5d.mockapi.io/api/airhos_v1",
  headers: { "Content-Type": "application/json" },
});

// ตัวอย่าง interceptors หากต้องการ
api.interceptors.response.use(
    (res) => res,
    (err) => {
        console.error("API Error: ", err?.response?.data || err.message)
        return Promise.reject(err)
    }
)
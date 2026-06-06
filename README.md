# BenFashion

BenFashion là dự án ecommerce thời trang cao cấp được xây dựng theo kiến trúc tách biệt `frontend` và `server`, dùng React + Vite cho giao diện và Express + SQL Server cho backend.

## 1. Giới thiệu project

- Website bán thời trang với giao diện luxury, tối giản và responsive.
- Hỗ trợ trang chủ, danh sách sản phẩm, chi tiết sản phẩm, giỏ hàng, checkout, lịch sử đơn hàng và dashboard quản trị.
- Backend sử dụng SQL Server, JWT, bcryptjs và hệ thống route/middleware rõ ràng.

## 2. Công nghệ

### Frontend
- React
- Vite
- React Router DOM
- Axios

### Backend
- Express
- CORS
- dotenv
- bcryptjs
- jsonwebtoken
- mssql
- nodemon

## 3. Cách setup

### Cài dependency

```bash
npm install
```

### Cấu hình môi trường

- Copy `server/.env.example` thành `server/.env`
- Copy `frontend/.env.example` thành `frontend/.env` nếu muốn đổi API URL

## 4. Cách tạo database

1. Mở SQL Server Management Studio
2. Kết nối SQL Server
3. Mở file `fashion_database_setup.sql`
4. Chạy toàn bộ script để tạo database `HieuFashionShopDB`

## 5. Cách chạy frontend/backend

### Chạy cả hai cùng lúc

```bash
npm run dev
```

### Chạy bằng file launcher trên Windows

```bash
run_all.bat
```

### Chạy riêng frontend

```bash
npm run dev -w frontend
```

### Chạy riêng backend

```bash
npm run dev -w server
```

## 6. Admin account

- Email: `admin@benfashion.com`
- Password: `123`

## 7. Scripts npm

### Root
- `npm run dev` - chạy frontend và backend cùng lúc bằng `concurrently`

### Frontend
- `npm run dev`
- `npm run build`
- `npm run preview`

### Backend
- `npm run dev`
- `npm start`

## 8. Folder structure

```text
BenFashion/
├─ frontend/
│  └─ src/
│     ├─ components/
│     ├─ pages/
│     └─ services/
├─ server/
│  └─ src/
│     ├─ config/
│     ├─ controllers/
│     ├─ middlewares/
│     ├─ models/
│     └─ routes/
├─ fashion_database_setup.sql
├─ package.json
├─ run_all.bat
└─ README.md
```

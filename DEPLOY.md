# 部署指南

## 部署到GitHub Pages

### 步骤1: 创建GitHub仓库
1. 登录GitHub账号
2. 点击右上角的"+"号，选择"New repository"
3. 输入仓库名称（如：qr-scanner-tool）
4. 设置为Public（公开）
5. 点击"Create repository"

### 步骤2: 上传代码
1. 将所有文件上传到仓库根目录
2. 或者使用Git命令：
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/你的用户名/仓库名.git
git push -u origin main
```

### 步骤3: 启用GitHub Pages
1. 进入仓库页面
2. 点击"Settings"标签
3. 在左侧菜单找到"Pages"
4. 在"Source"部分选择"Deploy from a branch"
5. 选择"main"分支和"/ (root)"文件夹
6. 点击"Save"

### 步骤4: 访问网站
- 等待几分钟后，GitHub会提供一个访问链接
- 链接格式：https://你的用户名.github.io/仓库名
- 用手机浏览器打开此链接即可使用

## 注意事项

1. **HTTPS要求**: GitHub Pages自动提供HTTPS，这是摄像头API的必要条件
2. **权限授权**: 首次访问时需要允许浏览器访问摄像头
3. **移动端优化**: 建议在手机浏览器中使用，体验更佳
4. **数据存储**: 扫码记录保存在浏览器本地存储中

## 自定义域名（可选）

如果你有自己的域名，可以：
1. 在仓库根目录创建CNAME文件
2. 文件内容写入你的域名（如：scanner.yourdomain.com）
3. 在域名DNS设置中添加CNAME记录指向你的GitHub Pages地址

## 故障排除

- **摄像头无法访问**: 检查浏览器权限设置
- **页面无法加载**: 确认GitHub Pages已正确配置
- **扫码不成功**: 确保光线充足，二维码清晰
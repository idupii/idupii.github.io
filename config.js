/**
 * 电子书索引站配置
 * ---------------------------------------------------------------
 * 把下面的 owner / repo 改成你自己的 GitHub 信息即可。
 * 例如仓库地址是 https://github.com/zhangsan/ebooks
 * 则 owner = "zhangsan"，repo = "ebooks"
 *
 * 如果是用户名站点仓库（https://github.com/zhangsan/zhangsan.github.io）
 * 则 owner = "zhangsan"，repo = "zhangsan.github.io"
 */
window.BOOK_INDEX_CONFIG = {
  // 仓库所有者（GitHub 用户名或组织名）
  owner: "idupii",

  // 仓库名
  repo: "idupii.github.io",

  // 分支名，一般是 main 或 master
  branch: "main",

  // 电子书所在目录（相对仓库根目录）。留空字符串表示扫描整个仓库
  rootDir: "books",

  // 需要索引的电子书格式（小写）
  extensions: ["pdf", "epub", "mobi", "azw3", "azw", "txt", "djvu", "cbz", "cbr", "docx"],

  // 站点标题，留空则使用默认值
  title: "我的电子书库",

  // 站点描述，留空则使用默认值
  description: "按目录整理，随时取阅",

  // 是否优先通过 GitHub API 实时读取目录。
  // 设为 false 时只读取本地 books.json（适合私有仓库或不想依赖 API 的情况）
  useApi: true,

  // 每页显示数量
  pageSize: 48
};

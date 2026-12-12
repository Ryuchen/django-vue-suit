# django-vue-suit · 从 Django 模型到管理界面

一个早期的 Django 界面实验。项目尝试把模型注册、表单配置与页面展示放在 Python 侧描述，再用 Vue 和 Ant Design Vue 渲染界面。示例工程与组件实现放在同一仓库，适合对照阅读。

## 从一个模型开始

先看 [demo/app/models.py](demo/app/models.py)，选取一个字段，再对照 [admin.py](demo/app/admin.py) 中的注册方式。沿着同一字段检查展示名称、默认值和校验规则的来源。

| Python 模块 | 设计问题 |
| --- | --- |
| [vueAdmin](vueSuit/vueAdmin/) | 如何组织模型注册、列表与管理页面？ |
| [vueForms](vueSuit/vueForms/) | 怎样把字段约束转换成前端表单配置？ |
| [vuePacks](vueSuit/vuePacks/) | 如何把展示方式组织成可注册的模块？ |

## 阅读示例配置

历史工程在 Django 的 `INSTALLED_APPS` 中使用下面的模块名。迁移到新版本前，请先检查 [setup.py](setup.py)、[变更记录](CHANGELOG.md) 和示例项目的实际配置。

```python
INSTALLED_APPS = [
    # 保留项目原有的 Django 应用
    "vueSuit.vueAdmin",
    "vueSuit.vueForms",
    "vueSuit.vuePacks",
]
```

这份配置展示模块之间的关系。原计划中的功能仍有未完成项，当前 Django 版本兼容性需要独立验证。前端提示不能替代服务端字段校验和权限检查。试验时请使用独立数据库，避免把示例库用于生产。

[历史路线图](https://github.com/Ryuchen/django-vue-suit/blob/legacy/README.md) · [文档目录](docs/) · [BSD 许可与贡献者声明](LICENSE)

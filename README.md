# django-vue-suit

django-vue-suit 是一套给 Django 项目用的管理界面。宿主项目继续用 Python 注册模型、声明列表和表单，页面由 Vue 和 Ant Design Vue 渲染。安装包名是 `vueSuit`。浏览器脚本和样式随包发布，运行时不需要 Node。

当前版本是 `0.1.0`，开发状态为 Alpha。这个包还没有发布到 PyPI。

更细的接入说明见 [中文文档](docs/Chinese/index.md) 和 [English documentation](docs/English/index.md)。变更见 [CHANGELOG.md](CHANGELOG.md)。

## 这个包是什么

`vueSuit` 提供三个模块：

| 模块 | 作用 |
| --- | --- |
| `vueSuit.vueAdmin` | 模型注册、登录、列表、编辑、删除和后台页面 |
| `vueSuit.vueForms` | 表单字段和 Ant Design Vue 控件模板 |
| `vueSuit.vuePacks` | 展示模块。当前管理页面不依赖它 |

它替代的是 Django 自带管理后台的页面层。权限、会话、ORM 和表单校验仍由 Django 处理。宿主项目不必安装 `django.contrib.admin`，也不能和它一起启用。

界面文案跟随 Django 的语言设置。当前语言是 `zh-hans` 或 `zh-cn` 时使用包内中文目录，其余语言使用源字符串。Ant Design Vue 和 dayjs 的内置文案一并跟随。

## 环境要求

- Python 3.12 或更新版本
- Django 5.2 LTS 到 6.1，也就是 `django>=5.2,<6.2`

仓库里的演示工程继续使用 Django 6.1.4。外部项目按上面的版本范围安装即可。

## 安装

现在不能靠 `pip install vueSuit` 安装。PyPI 上还没有这个包。请从本仓库或本地构建的发行包安装。

从仓库安装当前代码：

```bash
git clone https://github.com/Ryuchen/django-vue-suit.git
cd django-vue-suit
pip install .
```

开发时可以改用可编辑安装：

```bash
pip install -e .
```

或者先构建 wheel，再把该文件装进宿主项目：

```bash
python -m pip install -U pip setuptools wheel build
python -m build
pip install dist/vuesuit-0.1.0-py3-none-any.whl
```

安装之后，宿主项目不必再把本仓库放进 `PYTHONPATH`。发布到 PyPI 之后，安装命令才会变成 `pip install vueSuit`。

## 配置

在宿主项目的 `INSTALLED_APPS` 中同时加入 `vueSuit.vueAdmin` 和 `vueSuit.vueForms`。管理界面的控件模板在 `vueSuit.vueForms` 里。缺少它时，系统检查会报 `admin.E411`。

```python
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "vueSuit.vueAdmin",
    "vueSuit.vueForms",
    "myapp",
]
```

保留 session、auth、messages 中间件，以及 auth 和 messages 的模板上下文处理器。后台外壳会在同源 iframe 里打开页面。若宿主改写了 `X_FRAME_OPTIONS`，需要保持同源页面可以嵌入。

在项目 `urls.py` 中挂上后台：

```python
from django.urls import path
from vueSuit import vueAdmin

urlpatterns = [
    path("admin/", vueAdmin.site.urls),
]
```

后台内部的权限不足页和未知后台地址由插件自己返回 Vue 页面。若希望站点级的 400、403、404、500 和 CSRF 失败页也使用同一套页面，再接上：

```python
handler400 = "vueSuit.vueAdmin.views.errors.bad_request"
handler403 = "vueSuit.vueAdmin.views.errors.permission_denied"
handler404 = "vueSuit.vueAdmin.views.errors.page_not_found"
handler500 = "vueSuit.vueAdmin.views.errors.server_error"
```

```python
CSRF_FAILURE_VIEW = "vueSuit.vueAdmin.views.errors.csrf_failure"
```

然后执行迁移和检查。`vueSuit.vueAdmin` 会创建 `vue_admin_log`，用来记录后台里的新增、修改和删除。

```bash
python manage.py migrate
python manage.py check
```

在业务应用的 `admin.py` 里注册模型。`vueSuit.vueAdmin` 会自动导入各应用的 `admin.py`。已有项目如果把注册写在 `vueAdmin.py`，也会被导入。同一个模型不要在两个文件里各注册一次。

```python
from vueSuit import vueAdmin
from .models import Note

@vueAdmin.register(Note)
class NoteAdmin(vueAdmin.ModelAdmin):
    list_display = ("title",)
```

业务应用的 `AppConfig` 可以设置 `vueAdmin_icon` 和 `vueAdmin_order`。不设置时，后台菜单仍然可以打开。

演示工程的注册示例在 [demo/app/admin.py](demo/app/admin.py)。演示站点挂在站点根路径，见 [demo/demo/urls.py](demo/demo/urls.py)。演示库只用于本仓库试验，不要用于生产。

## 静态文件

模板通过 `{% static %}` 引用包内的 `vueAdmin/` 静态文件，包括 `density.css`、`base-surface.css`、`theme.js` 和 `form-submit.js`。开发时由 `django.contrib.staticfiles` 从已安装应用提供这些文件。部署时收集到 `STATIC_ROOT`：

```bash
python manage.py collectstatic
```

确认 `STATIC_URL`、静态文件查找器和 Web 服务器都能提供收集后的文件。运行时不需要再执行前端构建。

## 注册之后还可以做什么

模型字段默认使用的 Django 自带控件会换成对应的 Vue 控件。宿主自己的控件子类会原样保留，包括它的模板、渲染结果和 `Media`。自定义控件如果输出原生 `input`、`select` 或 `textarea`，提交时会带上这些带 `name` 的字段。更稳妥的做法是子类化 `vueForms` 控件，并输出已经会向表单注册的 Vue 组件。

列表筛选可以继续只自定义 `choices()`，这时仍使用默认下拉。若要换界面，给筛选器设置 `template`，指向一份 Vue 模板。列表页会在筛选行里包含这份模板，模板可以读取 `spec` 和 `cl`，并用 `{% adv_list_filter cl spec %}` 取得标题、选项和筛选样式。

`ModelAdmin` 和 `InlineModelAdmin` 的子类可以声明嵌套的 `class Media`。子类没有自己覆盖 `media` 属性时，这些 CSS 和 JS 会合并进页面。编辑页和列表页会输出合并后的 media。登录页输出的是 `form.media`。

组件样式可以在 Python 里声明。站点默认写在 `VUE_STYLE`，模型上的 `ModelAdmin.vue_style` 覆盖站点默认，字段 widget 的 `vttrs` 再覆盖模型声明。只接受白名单属性：`class`，`style` 字典里的 `width`、`minWidth`、`maxWidth`、`margin`、`padding`，以及 `size`、`type`、`allowClear`、`rows`。`rows` 用于文本域，必须是正整数。`style` 必须是字典，不能写颜色。

```python
from django.db import models
from vueSuit import vueAdmin, vueForms

class NoteAdmin(vueAdmin.ModelAdmin):
    vue_style = {
        "form": {"labelWidth": 120},
        "input": {"size": "middle", "style": {"width": "320px"}},
        "select": {"allowClear": True, "style": {"minWidth": "180px"}},
        "button": {"type": "primary", "size": "middle"},
        "list": {"class": "note-list"},
        "fields": {
            "title": {"style": {"width": "420px"}},
        },
    }
    formfield_overrides = {
        models.CharField: {
            "widget": vueForms.TextInput(vttrs={
                "size": "large",
                "style": {"width": "420px"},
            }),
        },
    }
```

保存、删除、登录和搜索由 Vue 按原来的字段名发出。没有文件时用表单编码，有文件时用 `multipart/form-data`，CSRF 仍放在 `csrfmiddlewaretoken`。

## 已知限制

- 包尚未发布到 PyPI，不能按 `pip install vueSuit` 安装。
- 不能和 `django.contrib.admin` 一起启用。两个应用的日志模型会争用同一组反向关联名。
- 开发状态是 Alpha。前端提示不能替代服务端字段校验和权限检查。
- 宿主在列表、只读字段、帮助文本和 `message_user` 里返回的自定义 HTML 按可信内容显示。
- 搜索参数和表格载荷以 JSON 脚本交给前端。
- 文件控件内部仍有隐藏的 `<input type="file">`，外面是 Vue 按钮。
- 删除确认页和修改密码页目前不输出 `ModelAdmin.media`。
- 自定义筛选模板必须是 Vue 模板。Django 管理后台那种 HTML 列表模板不能直接用。
- `vueSuit.vueForms` 目前没有独立的 `AppConfig`，但仍须写入 `INSTALLED_APPS`。
- 插件不附带用户管理注册。若要在后台管理用户，宿主需要自己注册用户模型。
- 模型若要使用“在站点上查看”，需要提供 `get_absolute_url`。
- 使用重置密码时，宿主需要自己配置邮件发送。
- 站点级错误页要宿主自己接上对应的 handler。不配时，只有后台内部的权限页和未知后台地址使用 Vue 页。
- 演示工程 `demo/` 不会打进 wheel。

## 文档

| 文档 | 内容 |
| --- | --- |
| [docs/Chinese/index.md](docs/Chinese/index.md) | 中文接入说明：安装、配置、静态文件、扩展和已知限制 |
| [docs/English/index.md](docs/English/index.md) | 对应的英文说明 |
| [CHANGELOG.md](CHANGELOG.md) | 版本变更 |
| [LICENSE](LICENSE) | BSD 许可与贡献者声明 |

试验时请使用独立数据库。

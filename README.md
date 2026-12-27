# django-vue-suit · 从 Django 模型到管理界面

django-vue-suit 把模型注册、表单配置与页面展示放在 Python 侧描述，再用 Vue 和 Ant Design Vue 渲染管理界面。安装包名是 `vueSuit`。运行时不需要 Node，浏览器构建文件随包发布。

## 安装

需要 Python 3.12 或更新版本，以及 Django 5.2 LTS 到 6.1，也就是 `django>=5.2,<6.2`。演示工程继续使用 Django 6.1.4。

这个包还没有发布到 PyPI，现在不能靠 `pip install vueSuit` 安装。发布之前，从源码或本地构建的发行包安装：

```bash
pip install /path/to/django-vue-suit
```

或者先构建 wheel，再安装该文件：

```bash
python -m pip install -U pip setuptools wheel build
python -m build
pip install dist/vuesuit-0.1.0-py3-none-any.whl
```

本地开发可以从仓库安装当前代码：

```bash
pip install -e .
```

安装之后，宿主项目不必再把本仓库放进 `PYTHONPATH`。发布到 PyPI 之后，安装命令才会变成 `pip install vueSuit`。接入步骤、静态文件和已知限制见 [中文说明](docs/Chinese/index.md) 和 [English notes](docs/English/index.md)。

## 接入宿主项目

在 `INSTALLED_APPS` 中加入 `vueSuit.vueAdmin` 和 `vueSuit.vueForms`。管理界面的表单控件模板在 `vueSuit.vueForms` 里，所以这两个应用都要启用。`vueSuit.vuePacks` 随包发布，当前管理页面不依赖它。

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

保留 session、auth、messages 中间件，以及 auth 和 messages 的模板上下文处理器。静态文件由 `django.contrib.staticfiles` 从已安装应用收集。后台外壳会在同源 iframe 里打开页面，插件会给这些页面加上允许同源嵌入的响应头。

在项目 `urls.py` 中挂上后台：

```python
from django.urls import path
from vueSuit import vueAdmin

urlpatterns = [
    path("admin/", vueAdmin.site.urls),
]
```

后台内部的权限不足页和未知后台地址由插件自己返回 Vue 页面，不依赖宿主的错误处理配置。如果希望站点级的 403、404、500、400 和 CSRF 失败页也使用同一套 Vue 页面，在 `urls.py` 和 `settings.py` 里接上：

```python
handler400 = "vueSuit.vueAdmin.views.errors.bad_request"
handler403 = "vueSuit.vueAdmin.views.errors.permission_denied"
handler404 = "vueSuit.vueAdmin.views.errors.page_not_found"
handler500 = "vueSuit.vueAdmin.views.errors.server_error"
```

```python
CSRF_FAILURE_VIEW = "vueSuit.vueAdmin.views.errors.csrf_failure"
```

然后执行迁移。`vueSuit.vueAdmin` 会创建 `vue_admin_log`，用来记录后台里的新增、修改和删除。部署时再收集静态文件。

```bash
python manage.py migrate
python manage.py collectstatic
```

## 注册模型

业务应用的 `AppConfig` 可以设置 `vueAdmin_icon` 和 `vueAdmin_order`。不设置时，后台菜单仍然可以打开。

在业务应用的 `admin.py` 里注册模型。`vueSuit.vueAdmin` 会自动导入各应用的 `admin.py`，不必安装 `django.contrib.admin`。不要同时启用 `django.contrib.admin`，否则日志模型的反向关联名会冲突。已有项目如果把注册写在 `vueAdmin.py`，也会被导入。同一个模型不要在两个文件里各注册一次。

```python
from vueSuit import vueAdmin
from .models import Thesis

@vueAdmin.register(Thesis)
class ThesisAdmin(vueAdmin.ModelAdmin):
    list_display = ("the_title",)
```

演示工程的注册示例在 [demo/app/admin.py](demo/app/admin.py)。演示站点挂在站点根路径，见 [demo/demo/urls.py](demo/demo/urls.py)。

## 自定义控件、筛选和 Media

模型字段默认使用的 Django 自带控件会换成对应的 Vue 控件。宿主自己的控件子类会原样保留，包括它的模板、渲染结果和 `Media`。自定义控件如果输出原生 `input`、`select` 或 `textarea`，提交时会带上这些带 `name` 的字段。更稳妥的做法是子类化 `vueForms` 控件，并输出已经会向表单注册的 Vue 组件。

列表筛选可以继续只自定义 `choices()`，这时仍使用默认下拉。若要换界面，给筛选器设置 `template`，指向一份 Vue 模板。列表页会在筛选行里包含这份模板，模板可以读取 `spec` 和 `cl`，并用 `{% adv_list_filter cl spec %}` 取得标题、选项和筛选样式。Django 管理后台那种 HTML 列表模板不能直接用在这个 Vue 列表页上。

`ModelAdmin` 和 `InlineModelAdmin` 的子类可以声明嵌套的 `class Media`。子类没有自己覆盖 `media` 属性时，这些 CSS 和 JS 会合并进页面。编辑页和列表页会输出合并后的 media。登录页输出的是 `form.media`。删除确认页和修改密码页目前不输出 `ModelAdmin.media`。

## Python 样式

组件样式可以在 Python 里声明。站点默认写在 `VUE_STYLE`，模型上的 `ModelAdmin.vue_style` 覆盖站点默认，字段 widget 的 `vttrs` 再覆盖模型声明。只接受白名单属性：`class`，`style` 字典里的 `width`、`minWidth`、`maxWidth`、`margin`、`padding`，以及 `size`、`type`、`allowClear`、`rows`。`rows` 用于文本域，必须是正整数。`style` 必须是字典，不能是任意字符串，也不能写颜色。文本域、复选框、单选、多选框、文件控件和 raw id 输入框会使用这些声明。

```python
from django.db import models
from vueSuit import vueAdmin, vueForms

class ThesisAdmin(vueAdmin.ModelAdmin):
    vue_style = {
        'form': {'labelWidth': 120},
        'input': {'size': 'middle', 'style': {'width': '320px'}},
        'select': {'allowClear': True, 'style': {'minWidth': '180px'}},
        'button': {'type': 'primary', 'size': 'middle'},
        'list': {'class': 'thesis-list'},
        'filter': {'size': 'middle'},
        'inline': {'size': 'small'},
        'fields': {
            'the_title': {'style': {'width': '420px'}},
        },
    }
    formfield_overrides = {
        models.CharField: {
            'widget': vueForms.TextInput(vttrs={
                'size': 'large',
                'style': {'width': '420px'},
            }),
        },
    }
```

| Python 模块 | 作用 |
| --- | --- |
| [vueAdmin](vueSuit/vueAdmin/) | 模型注册、列表与管理页面 |
| [vueForms](vueSuit/vueForms/) | 把字段约束转换成前端表单配置 |
| [vuePacks](vueSuit/vuePacks/) | 展示模块，当前管理页面不依赖它 |

列表、历史和表格内联由 `a-table` 按数据渲染。排序仍使用查询参数 `o`，行选择仍提交 `_selected_action`，可编辑单元格和内联字段名保持不变。保存、删除、登录和搜索由 Vue 按原来的字段名发出；没有文件时用表单编码，有文件时用 `multipart/form-data`，CSRF 仍放在 `csrfmiddlewaretoken`。视图仍按原来的表单字段处理请求。列表、历史和内联单元格由 Vue 按结构化数据渲染。删除确认、保存成功消息和文件字段里的内置链接也由 Vue 渲染。宿主在列表、只读字段、帮助文本和 `message_user` 里返回的自定义 HTML 仍按可信内容显示。

界面文案跟随 Django 的语言设置。当前语言是 `zh-hans` 或 `zh-cn` 时使用包内中文目录，其余语言使用源字符串。Ant Design Vue 和 dayjs 的内置文案一并跟随。首页折线图按当前用户能查看的已注册模型统计每年记录数，饼图统计这些模型的记录数。

前端提示不能替代服务端字段校验和权限检查。试验时请使用独立数据库。

[变更记录](CHANGELOG.md) · [BSD 许可与贡献者声明](LICENSE)

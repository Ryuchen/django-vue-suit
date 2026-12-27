from django.db import models


class Note(models.Model):
    title = models.CharField(max_length=120)
    body = models.TextField(blank=True)

    def __str__(self):
        return self.title

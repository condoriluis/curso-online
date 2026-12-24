"use client";
import * as a from "@/modules/authoring/actions";
import { RunButton } from "./action";

/* Las acciones de servidor se llaman desde aquí para que las páginas solo pasen datos. */
export const Duplicate = ({ id }: { id: string }) => <RunButton to="editor" label="Duplicar" run={() => a.duplicateCourse(id)} confirm="Se copian los textos, el temario y los cuestionarios. La portada, los videos y los archivos no. ¿Continuar?" />;
export const Archive = ({ id, archived }: { id: string; archived: boolean }) => archived
  ? <RunButton label="Volver a publicar" run={() => a.archiveCourse(id, false)} />
  : <RunButton label="Archivar" run={() => a.archiveCourse(id, true)} confirm="El curso dejará de verse en el catálogo. Quienes ya tienen acceso lo conservan. ¿Archivar?" />;
export const DeleteCourse = ({ id, title }: { id: string; title: string }) => <RunButton kind="danger" to="/instructor" label="Eliminar curso" run={() => a.deleteCourse(id)} confirm={`¿Eliminar “${title}” con su temario y archivos? No se puede deshacer.`} />;
export const Withdraw = ({ id, change }: { id: string; change?: boolean }) => <RunButton label={change ? "Descartar los cambios" : "Retirar de la revisión"} run={() => a.withdrawCourse(id)} confirm={change ? "El título y el precio seguirán como están publicados. ¿Descartar?" : "Podrás editarlo y tendrás que enviarlo de nuevo. ¿Retirar?"} />;
export const Respond = ({ id }: { id: string }) => <div className="flex gap-2"><RunButton kind="primary" label="Aceptar" run={() => a.respondInvitation(id, true)} /><RunButton label="Rechazar" run={() => a.respondInvitation(id, false)} /></div>;
export const CancelInvite = ({ course, id }: { course: string; id: string }) => <RunButton label="Cancelar invitación" run={() => a.cancelInvitation(course, id)} />;
export const RemoveInstructor = ({ course, user, self }: { course: string; user: string; self: boolean }) => <RunButton kind="danger" to={self ? "/instructor" : undefined} label={self ? "Salir del curso" : "Quitar"} run={() => a.removeInstructor(course, user)} confirm="Su porcentaje volverá al titular y dejará de editar el curso. ¿Continuar?" />;
export const DeleteLesson = ({ course, id, title }: { course: string; id: string; title: string }) => <RunButton kind="danger" to={`/instructor/cursos/${course}/temario`} label="Eliminar clase" run={() => a.deleteLesson(course, id)} confirm={`¿Eliminar “${title}” con sus archivos? No se puede deshacer.`} />;
export const RemoveAsset = ({ course, id, name }: { course: string; id: string; name: string }) => <RunButton label="Quitar" run={() => a.removeAsset(course, id)} confirm={`¿Quitar “${name}”? No se puede deshacer.`} />;
